import { useState, useEffect, useMemo } from "react";
import { MapContainer, TileLayer, CircleMarker, Popup } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import "./App.css";

const API_URL = "http://localhost:8001/weather";

// จัดระดับ "สถานะฝนปัจจุบัน" จากค่า precipitation_mm ที่วัดได้ ณ ขณะนั้น
// (ไม่ใช่การพยากรณ์ล่วงหน้า แต่เป็นสิ่งที่กำลังเกิดขึ้นจริงตอนนี้)
function getRainStatus(mm) {
  if (mm === 0) return { label: "ไม่มีฝน", color: "#94A3B8", level: 0 };
  if (mm <= 0.5) return { label: "ฝนเล็กน้อย", color: "#7EC8E3", level: 1 };
  if (mm <= 2) return { label: "ฝนปานกลาง", color: "#2E86AB", level: 2 };
  return { label: "ฝนหนัก", color: "#B3282D", level: 3 };
}

function getTempColor(temp) {
  if (temp < 25) return "#2E86AB";
  if (temp < 28) return "#4CAF50";
  if (temp < 31) return "#FF9800";
  return "#E4572E";
}

function App() {
  const [weatherData, setWeatherData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState("province");
  const [sortDir, setSortDir] = useState("asc");
  const [theme, setTheme] = useState("light");

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  useEffect(() => {
    fetch(API_URL)
      .then((res) => res.json())
      .then((data) => {
        setWeatherData(data);
        setLoading(false);
      })
      .catch((err) => {
        console.error("โหลดข้อมูลล้มเหลว:", err);
        setLoading(false);
      });
  }, []);

  function handleSort(key) {
    if (sortKey === key) {
      setSortDir(sortDir === "asc" ? "desc" : "asc");
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  const filteredSorted = useMemo(() => {
    let rows = weatherData.filter((row) =>
      row.province.includes(search)
    );
    rows.sort((a, b) => {
      const va = a[sortKey];
      const vb = b[sortKey];
      const cmp = typeof va === "string" ? va.localeCompare(vb) : va - vb;
      return sortDir === "asc" ? cmp : -cmp;
    });
    return rows;
  }, [weatherData, search, sortKey, sortDir]);

  const rainingCount = weatherData.filter((d) => d.precipitation_mm > 0).length;
  const heavyRainCount = weatherData.filter((d) => d.precipitation_mm > 2).length;
  const avgTemp = weatherData.length
    ? (weatherData.reduce((s, d) => s + d.temperature_c, 0) / weatherData.length).toFixed(1)
    : "-";

  if (loading) {
    return <div className="loading-screen">กำลังเชื่อมต่อสถานีตรวจอากาศ...</div>;
  }

  return (
    <div className="dashboard">
      <div className="header">
        <div>
          <div className="eyebrow">STATION NETWORK</div>
          <h1 className="title">Thailand Weather Dashboard</h1>
          <p className="subtitle">
            ข้อมูลอากาศ 77 จังหวัด อัปเดตอัตโนมัติทุกวันผ่าน Apache Airflow
          </p>
        </div>
        <button
          className="theme-toggle"
          onClick={() => setTheme(theme === "light" ? "dark" : "light")}
        >
          {theme === "light" ? "🌙 Dark" : "☀️ Light"}
        </button>
      </div>

      <div className="stats-row">
        <div className="stat-card">
          <div className="label">Provinces Monitored</div>
          <div className="value">{weatherData.length}</div>
        </div>
        <div className="stat-card">
          <div className="label">Avg Temperature</div>
          <div className="value">{avgTemp}°C</div>
        </div>
        <div className="stat-card rain">
          <div className="label">จังหวัดที่มีฝนตกตอนนี้</div>
          <div className="value">{rainingCount}</div>
        </div>
        <div className="stat-card hot">
          <div className="label">พื้นที่ฝนตกหนัก</div>
          <div className="value">{heavyRainCount}</div>
        </div>
      </div>

      <div className="panel">
        <h3>แผนที่สถานะฝนปัจจุบัน</h3>
        <div className="map-wrap">
          <MapContainer center={[13.7563, 101.5]} zoom={5} style={{ height: "100%" }}>
            <TileLayer
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              attribution="&copy; OpenStreetMap contributors"
            />
            {weatherData.map((row) => {
              const rain = getRainStatus(row.precipitation_mm);
              return (
                <CircleMarker
                  key={row.province}
                  center={[row.lat, row.lon]}
                  radius={rain.level === 0 ? 5 : 6 + rain.level * 2}
                  pathOptions={{
                    fillColor: rain.color,
                    color: "#FFFFFF",
                    weight: 1,
                    fillOpacity: 0.85,
                  }}
                >
                  <Popup>
                    <b>{row.province}</b>
                    <br />
                    🌧️ {rain.label} ({row.precipitation_mm} mm)
                    <br />
                    🌡️ {row.temperature_c}°C &nbsp; 💧 {row.humidity_percent}%
                    <br />
                    💨 {row.wind_speed_kmh} km/h
                  </Popup>
                </CircleMarker>
              );
            })}
          </MapContainer>
        </div>
        <div className="rain-legend">
          <div className="rain-legend-item"><span className="dot" style={{ background: "#94A3B8" }}></span>ไม่มีฝน</div>
          <div className="rain-legend-item"><span className="dot" style={{ background: "#7EC8E3" }}></span>ฝนเล็กน้อย</div>
          <div className="rain-legend-item"><span className="dot" style={{ background: "#2E86AB" }}></span>ฝนปานกลาง</div>
          <div className="rain-legend-item"><span className="dot" style={{ background: "#B3282D" }}></span>ฝนหนัก</div>
        </div>
      </div>

      <div className="panel">
        <div className="table-controls">
          <h3>ข้อมูลครบทุกจังหวัด ({filteredSorted.length})</h3>
          <input
            className="search-input"
            placeholder="ค้นหาจังหวัด..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <table>
          <thead>
            <tr>
              <th onClick={() => handleSort("province")}>จังหวัด</th>
              <th onClick={() => handleSort("temperature_c")}>อุณหภูมิ</th>
              <th onClick={() => handleSort("humidity_percent")}>ความชื้น</th>
              <th onClick={() => handleSort("precipitation_mm")}>ฝน (mm)</th>
              <th>สถานะฝน</th>
              <th onClick={() => handleSort("wind_speed_kmh")}>ลม (km/h)</th>
            </tr>
          </thead>
          <tbody>
            {filteredSorted.map((row) => {
              const rain = getRainStatus(row.precipitation_mm);
              return (
                <tr key={row.province}>
                  <td>{row.province}</td>
                  <td style={{ color: getTempColor(row.temperature_c) }}>
                    {row.temperature_c}°C
                  </td>
                  <td>{row.humidity_percent}%</td>
                  <td>{row.precipitation_mm}</td>
                  <td>
                    <span
                      className="badge"
                      style={{ background: rain.color + "22", color: rain.color }}
                    >
                      {rain.label}
                    </span>
                  </td>
                  <td>{row.wind_speed_kmh}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default App;