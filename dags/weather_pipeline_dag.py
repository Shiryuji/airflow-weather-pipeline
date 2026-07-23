from airflow import DAG
from airflow.operators.python import PythonOperator
from datetime import datetime, timedelta
import requests
import pandas as pd

default_args = {
    "owner": "shiryu",
    "retries": 1,
    "retry_delay": timedelta(minutes=2),
}

dag = DAG(
    dag_id="thailand_weather_pipeline",
    default_args=default_args,
    description="ดึงข้อมูลอากาศครบ 77 จังหวัดของไทยอัตโนมัติทุกวัน พร้อมเช็คคุณภาพข้อมูล",
    start_date=datetime(2026, 7, 20),
    schedule_interval="@daily",
    catchup=False,
    tags=["portfolio", "etl", "automation", "weather"],
)


def fetch_weather(**context):
    """Task 1: ดึงรายชื่อ+พิกัด 77 จังหวัด แล้วดึงอากาศปัจจุบันของทุกจังหวัดในคำขอเดียว"""

    # ขั้นที่ 1: ดึงรายชื่อจังหวัด + พิกัดจาก GitHub (reference data)
    provinces_url = "https://raw.githubusercontent.com/dataengineercafe/thailand-province-latitude-longitude/main/provinces.csv"
    provinces_df = pd.read_csv(provinces_url)

    print(f"ดึงรายชื่อจังหวัดสำเร็จ: {len(provinces_df)} จังหวัด")

    # ขั้นที่ 2: Open-Meteo รองรับการส่งพิกัดหลายจุดพร้อมกันในคำขอเดียว
    # โดยคั่นด้วยเครื่องหมายจุลภาค (,) แทนที่จะยิง request แยกทีละจังหวัด (77 ครั้ง)
    lats = ",".join(provinces_df["province_lat"].astype(str))
    lons = ",".join(provinces_df["province_lon"].astype(str))

    url = "https://api.open-meteo.com/v1/forecast"
    params = {
        "latitude": lats,
        "longitude": lons,
        "current": "temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m",
        "timezone": "Asia/Bangkok",
    }

    response = requests.get(url, params=params)
    data = response.json()

    # เมื่อส่งหลายพิกัด Open-Meteo จะตอบกลับเป็น "list" ของผลลัพธ์ เรียงลำดับตรงกับที่ส่งไป
    all_weather = []
    for i, province_row in provinces_df.iterrows():
        current = data[i]["current"]
        all_weather.append({
            "province": province_row["province_name"],
            "lat": province_row["province_lat"],
            "lon": province_row["province_lon"],
            "date": current["time"],
            "temperature_c": current["temperature_2m"],
            "humidity_percent": current["relative_humidity_2m"],
            "precipitation_mm": current["precipitation"],
            "wind_speed_kmh": current["wind_speed_10m"],
        })

    df = pd.DataFrame(all_weather)
    df.to_csv("/opt/airflow/dags/scripts/latest_weather.csv", index=False, encoding="utf-8-sig")

    print(f"ดึงข้อมูลอากาศสำเร็จ {len(df)} จังหวัด")
    return len(df)


def check_data_quality(**context):
    """Task 2: ตรวจสอบคุณภาพข้อมูลก่อนไปขั้นตอนถัดไป"""
    df = pd.read_csv("/opt/airflow/dags/scripts/latest_weather.csv")

    errors = []

    if len(df) != 77:
        errors.append(f"จำนวนจังหวัดไม่ครบ: ได้ {len(df)} จังหวัด (ควรมี 77)")

    if df["temperature_c"].isnull().any():
        errors.append("พบค่า temperature_c ที่เป็นค่าว่าง")

    if (df["temperature_c"] < 0).any() or (df["temperature_c"] > 50).any():
        errors.append("พบค่าอุณหภูมิที่ผิดปกติ (นอกช่วง 0-50°C)")

    if (df["humidity_percent"] < 0).any() or (df["humidity_percent"] > 100).any():
        errors.append("พบค่าความชื้นที่ผิดปกติ (นอกช่วง 0-100%)")

    if errors:
        error_message = "Data quality check ล้มเหลว:\n" + "\n".join(errors)
        raise ValueError(error_message)

    print("Data quality check ผ่านทุกข้อ ✅")
    return True


fetch_task = PythonOperator(
    task_id="fetch_weather",
    python_callable=fetch_weather,
    dag=dag,
)

quality_check_task = PythonOperator(
    task_id="check_data_quality",
    python_callable=check_data_quality,
    dag=dag,
)

fetch_task >> quality_check_task