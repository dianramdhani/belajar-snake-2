# Snake AI dengan Q-Learning

Projek ini adalah implementasi game Snake klasik yang ditenagai oleh AI menggunakan algoritma **Q-Learning**. Dibuat dengan **React**, **TypeScript**, dan **Tailwind CSS v4**.

## ✨ Fitur Utama

- **🧠 Smart AI**: Bot yang belajar melalui reinforcement learning (Q-Learning) untuk menghindari rintangan dan mencari makanan.
- **🎮 Hybrid Mode**: Toggle antar mode **Manual** (Keyboard) dan **AI Auto-Pilot**.
- **📊 Real-time Stats**: Dashboard skor, jumlah moves, dan status mode di layar.
- **🛠️ Dev Mode Logger**: Sistem log performa AI yang tersimpan otomatis di folder `.dev/`.
- **🚀 High-Speed Training**: Infrastruktur pelatihan model yang mampu menjalankan ribuan episode per detik.

## 🛠️ Tech Stack

- **Frontend**: React 19, Vite 8, TypeScript 5.9
- **Styling**: Tailwind CSS v4, Lucide React (Icons)
- **AI Engine**: Custom Q-Learning Implementation
- **Tools**: Husky, ESLint, lint-staged

## 🚀 Cara Menjalankan

### 1. Instalasi Dependensi
Pastikan Anda sudah memiliki Node.js dan Yarn terinstal:
```bash
yarn install
```

### 2. Menjalankan Game (Development)
Untuk memainkan game secara lokal:
```bash
yarn dev
```
Buka [http://localhost:5173](http://localhost:5173) di browser Anda.

### 3. Melatih AI (Training)
Jika Anda ingin melatih model AI dari nol:
```bash
yarn train
```
Model yang terlatih akan disimpan secara otomatis di `src/ai/q-table.json`.

## 🕹️ Cara Bermain

1. **Mode Manual**: Gunakan tombol **Panah** atau **W, A, S, D** untuk mengarahkan ular.
2. **Mode AI**: Klik tombol **AI Auto** untuk membiarkan bot mengambil alih.
3. **Restart**: Klik tombol **Restart** jika game over atau ingin memulai sesi baru.

## 📁 Struktur Projek

- `src/game/`: Logika inti mesin game Snake.
- `src/ai/`: Implementasi Q-Learning Agent dan State Encoder.
- `src/components/`: Komponen UI (GameBoard, Snake, Food, dll).
- `src/logger/`: Utilitas pencatatan log untuk development.
- `scripts/`: Berisi skrip pelatihan model AI.
- `docs/`: Dokumentasi teknis, glossary log, dan spesifikasi desain.

---

Dibuat untuk keperluan belajar reinforcement learning dalam lingkungan web modern.
