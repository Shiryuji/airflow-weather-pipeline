# Thailand Weather Automated Data Pipeline

โปรเจกต์ Data Engineering: ดึงข้อมูลอากาศครบ 77 จังหวัดของประเทศไทยอัตโนมัติทุกวัน
ผ่าน Apache Airflow พร้อมระบบตรวจสอบคุณภาพข้อมูล (data quality check)

## ทำไมถึงทำโปรเจกต์นี้

จำลอง production-grade ETL pipeline ที่ใช้งานจริงในองค์กร โดยเน้นที่ **automation
และ orchestration** — สิ่งที่ต่างจากการ scrape ข้อมูลแบบ manual คือ pipeline นี้
รันเองตามตารางเวลา ตรวจสอบตัวเอง และหยุดทันทีถ้าข้อมูลผิดปกติ

## สถาปัตยกรรม (Architecture)

## เทคโนโลยีที่ใช้

- **Apache Airflow 2.10.4** — orchestration และ scheduling
- **Docker Compose** — รัน Airflow แบบ multi-container (webserver, scheduler, worker, postgres, redis)
- **Python** — requests, pandas
- **Open-Meteo API** — ข้อมูลอากาศแบบ real-time ไม่ต้องใช้ API key

## Pipeline ทำงานอย่างไร

1. **fetch_weather** — ดึงรายชื่อ+พิกัด 77 จังหวัดจาก GitHub (reference data)
   จากนั้นส่งพิกัดทั้งหมดในคำขอเดียว (batch request) ไปยัง Open-Meteo API
   เพื่อดึงอากาศปัจจุบันของทุกจังหวัดพร้อมกัน (แทนที่จะยิง request แยกทีละจังหวัด)

2. **check_data_quality** — ตรวจสอบข้อมูลก่อนไปขั้นตอนถัดไป:
   - จำนวนจังหวัดต้องครบ 77
   - ต้องไม่มีค่าว่างในคอลัมน์อุณหภูมิ
   - อุณหภูมิต้องอยู่ในช่วงสมเหตุสมผล (0-50°C)
   - ความชื้นต้องอยู่ในช่วง 0-100%

   ถ้าพบปัญหาใดๆ pipeline จะ**หยุดทันที** (task ล้มเหลว) ไม่ปล่อยข้อมูลเสียผ่านไป

## ตั้งเวลารันอัตโนมัติทุกวัน

```python
schedule_interval="@daily"
```

## วิธีรันโปรเจกต์

```bash
# เริ่มต้น Airflow ครั้งแรก
docker compose up airflow-init

# รัน Airflow ทุก service
docker compose up -d

# เปิด Airflow UI
# http://localhost:8080 (username: airflow, password: airflow)
```

## แผนพัฒนาต่อ (Roadmap)

- [ ] เพิ่มการแจ้งเตือนผ่าน Line Notify/Email เมื่อ pipeline ล้มเหลว
- [ ] โหลดข้อมูลเข้า cloud data warehouse (BigQuery)
- [ ] เก็บ historical data เพื่อวิเคราะห์เทรนด์อากาศย้อนหลัง
- [ ] เพิ่ม visualization dashboard

## หมายเหตุ

โปรเจกต์นี้ทำเพื่อการเรียนรู้และพอร์ตโฟลิโอส่วนตัว (educational/personal use)
ใช้ Open-Meteo API แบบสาธารณะที่เปิดให้ใช้งานฟรีโดยไม่ต้องมี API key