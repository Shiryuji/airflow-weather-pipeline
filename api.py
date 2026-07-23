from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import pandas as pd

app = FastAPI(title="Thailand Weather API")

# อนุญาตให้หน้าเว็บ (ที่อาจรันคนละ port) เรียก API นี้ได้
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def home():
    return {"message": "Thailand Weather API"}


@app.get("/weather")
def get_weather():
    df = pd.read_csv("dags/scripts/latest_weather.csv")
    return df.to_dict(orient="records")