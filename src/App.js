import { useState, useRef } from "react";
import { MapContainer, TileLayer, Polyline, Marker, Popup, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "./App.css";

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: require("leaflet/dist/images/marker-icon-2x.png"),
  iconUrl: require("leaflet/dist/images/marker-icon.png"),
  shadowUrl: require("leaflet/dist/images/marker-shadow.png"),
});

const RENKLER = ["#e74c3c", "#3b82f6", "#2ecc71", "#f39c12", "#9b59b6", "#1abc9c"];

function HaritaOrtala({ rotalar }) {
  const map = useMap();
  const tumNoktalar = Object.values(rotalar).flat();
  if (tumNoktalar.length > 0) {
    map.fitBounds(tumNoktalar.map(k => [k.lat, k.lng]));
  }
  return null;
}

function App() {
  const [durum, setDurum]     = useState(null);
  const [mesaj, setMesaj]     = useState("");
  const [surukle, setSurukle] = useState(false);
  const [rotalar, setRotalar] = useState({});
  const inputRef = useRef();

  const dosyaGonder = async (file) => {
    if (!file) return;
    if (!file.name.endsWith(".txt")) {
      setDurum("hata"); setMesaj("Lütfen sadece .txt dosyası yükleyin."); return;
    }

    setDurum("yukleniyor"); setMesaj(""); setRotalar({});

    const formData = new FormData();
    formData.append("file", file);

    try {
      const uploadRes  = await fetch("http://localhost:8080/api/upload", {
        method: "POST", body: formData,
      });
      const uploadData = await uploadRes.json();

      if (!uploadRes.ok) {
        setDurum("hata"); setMesaj("✘ " + uploadData.mesaj); return;
      }

      const rotaRes  = await fetch("http://localhost:8080/api/rotalar");
      const rotaData = await rotaRes.json();

      if (!rotaData || Object.keys(rotaData).length === 0) {
        setDurum("hata"); setMesaj("Rota verisi bulunamadı."); return;
      }

      const yeniRotalar = {};
      Object.entries(rotaData).forEach(([plaka, kayitlar]) => {
        yeniRotalar[plaka] = kayitlar.map(k => ({
          lat: k.enlem, lng: k.boylam, tarih: k.tarih,
        }));
      });

      setRotalar(yeniRotalar);
      setDurum("basarili");
      setMesaj(`✔ ${uploadData.kayitSayisi} kayıt aktarıldı. ${Object.keys(yeniRotalar).length} araç haritada gösteriliyor.`);

    } catch {
      setDurum("hata"); setMesaj("✘ Sunucuya bağlanılamadı.");
    }
  };

  const onDrop     = (e) => { e.preventDefault(); setSurukle(false); dosyaGonder(e.dataTransfer.files[0]); };
  const onDragOver = (e) => { e.preventDefault(); setSurukle(true); };

  const plakaListesi = Object.keys(rotalar);
  const haritaGoster = plakaListesi.length > 0;

  return (
    <div className="sayfa">
      <div className="kart">
        <h1 className="baslik">📍 GPS Veri Aktarıcı</h1>

        {/* SÜRÜKLE BIRAK */}
        <div
          className={`alan ${surukle ? "surukle" : ""}`}
          onDrop={onDrop}
          onDragOver={onDragOver}
          onDragLeave={() => setSurukle(false)}
          onClick={() => inputRef.current.click()}
        >
          <div className="ikon">📂</div>
          <p>{surukle ? "Bırakın!" : "Dosyayı buraya sürükleyin"}</p>
          <span className="veya">ya da tıklayın</span>
          <input
            ref={inputRef}
            type="file"
            accept=".txt"
            style={{ display: "none" }}
            onChange={e => dosyaGonder(e.target.files[0])}
          />
        </div>

        {/* BİLDİRİM */}
        {durum === "yukleniyor" && <div className="bildirim yukleniyor">⏳ Aktarılıyor...</div>}
        {durum === "basarili"   && <div className="bildirim basarili">{mesaj}</div>}
        {durum === "hata"       && <div className="bildirim hata">{mesaj}</div>}

        {/* PLAKA LİSTESİ */}
        {haritaGoster && (
          <div className="plaka-liste">
            {plakaListesi.map((plaka, i) => (
              <span
                key={plaka}
                className="plaka-badge"
                style={{ borderColor: RENKLER[i % RENKLER.length], color: RENKLER[i % RENKLER.length] }}
              >
                ● {plaka}
              </span>
            ))}
          </div>
        )}

        {/* HARİTA */}
        {haritaGoster && (
          <div className="harita-alani">
            <MapContainer
              center={[39.0, 35.0]}
              zoom={6}
              style={{ width: "100%", height: "500px", borderRadius: "12px" }}
            >
              <TileLayer
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                attribution='&copy; <a href="https://openstreetmap.org">OpenStreetMap</a>'
              />
              <HaritaOrtala rotalar={rotalar} />

              {plakaListesi.map((plaka, i) => {
                const renk    = RENKLER[i % RENKLER.length];
                const noktalar = rotalar[plaka];
                return (
                  <div key={plaka}>
                    <Polyline
                      positions={noktalar.map(k => [k.lat, k.lng])}
                      pathOptions={{ color: renk, weight: 4, opacity: 0.8 }}
                    />
                    <Marker position={[noktalar[0].lat, noktalar[0].lng]}>
                      <Popup>
                        <b>{plaka}</b><br />
                        ▶ Başlangıç<br />
                        {noktalar[0].tarih}
                      </Popup>
                    </Marker>
                    <Marker position={[noktalar[noktalar.length - 1].lat, noktalar[noktalar.length - 1].lng]}>
                      <Popup>
                        <b>{plaka}</b><br />
                        ⏹ Bitiş<br />
                        {noktalar[noktalar.length - 1].tarih}
                      </Popup>
                    </Marker>
                  </div>
                );
              })}
            </MapContainer>
          </div>
        )}
      </div>
    </div>
  );
}

export default App;