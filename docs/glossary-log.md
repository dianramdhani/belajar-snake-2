# Glossary: Log Variables

**File**: `.dev/ai.log`  
**Versi**: 1.0  
**Terakhir Update**: 22 Maret 2026

---

## Overview

File log `.dev/ai.log` menggunakan notasi kompak untuk meminimalkan ukuran file. Setiap baris log merepresentasikan satu move AI dalam game Snake.

---

## Format Log

```
[EP:{m}] a({x},{y}) b({x},{y}) c:{dir} d:{action} e:{hash} f:{q_before} g:{q_after} h:{reward} i:{explore} j:{dist} k:{danger} l:{length}
```

### Contoh Log Line

```
[EP:1523] a(7,8) b(12,5) c:1 d:1 e:0x4F2A f:0.45 g:0.52 h:0.5 i:0 j:7 k:2 l:45
```

---

## Variabel Glossary

### `a` - Snake Head Position

| Property | Value |
|----------|-------|
| **Deskripsi** | Posisi kepala snake saat ini |
| **Format** | Tuple `(x, y)` |
| **Range** | `x: 0-14`, `y: 0-14` (grid 15×15) |
| **Contoh** | `a(7,8)` = kepala snake di kolom 7, baris 8 |

**Visualisasi**:
```
Grid 15×15:
  0  1  2  3  4  5  6  7  8  9 10 11 12 13 14
0 .  .  .  .  .  .  .  .  .  .  .  .  .  .  .
1 .  .  .  .  .  .  .  .  .  .  .  .  .  .  .
...
8 .  .  .  .  .  .  .  H  .  .  .  .  .  .  .  ← a(7,8) = Head di sini
...
```

---

### `b` - Food Position

| Property | Value |
|----------|-------|
| **Deskripsi** | Posisi makanan yang harus dimakan |
| **Format** | Tuple `(x, y)` |
| **Range** | `x: 0-14`, `y: 0-14` |
| **Contoh** | `b(12,5)` = makanan di kolom 12, baris 5 |

---

### `c` - Current Direction

| Property | Value |
|----------|-------|
| **Deskripsi** | Arah pergerakan snake saat ini |
| **Format** | Integer `0-3` |
| **Mapping** | `0` = Up, `1` = Right, `2` = Down, `3` = Left |
| **Contoh** | `c:1` = snake sedang bergerak ke kanan |

**Direction Mapping**:
```
     0 (Up)
       ↑
3 (Left) ← · → 1 (Right)
       ↓
     2 (Down)
```

---

### `d` - Chosen Action

| Property | Value |
|----------|-------|
| **Deskripsi** | Aksi yang dipilih AI untuk move berikutnya |
| **Format** | Integer `0-3` (sama dengan direction) |
| **Mapping** | `0` = Up, `1` = Right, `2` = Down, `3` = Left |
| **Contoh** | `d:1` = AI memutuskan untuk bergerak ke kanan |

**Catatan**: `d` bisa sama dengan `c` (lanjut lurus) atau berbeda (belok).

---

### `e` - State Hash

| Property | Value |
|----------|-------|
| **Deskripsi** | Unique identifier untuk state saat ini (digunakan untuk Q-table lookup) |
| **Format** | Hex string atau encoded string |
| **Komponen** | headX, headY, direction, foodX, foodY, dangerMask |
| **Contoh** | `e:0x4F2A` atau `e:7,7,1,12,5,0` |

**State Encoding**:
```
State = (headX, headY, direction, foodX, foodY, dangerMask)
Contoh: head(7,7), direction=1, food(12,5), dangerMask=0
Hash: "7,7,1,12,5,0"
```

---

### `f` - Q-Value Before Update

| Property | Value |
|----------|-------|
| **Deskripsi** | Nilai Q (quality) untuk state-action pair SEBELUM update |
| **Format** | Float `-10.0 sampai +10.0` |
| **Contoh** | `f:0.45` = expected reward sebelum update adalah 0.45 |

**Apa itu Q-Value?**
- Q-Value = expected cumulative reward untuk mengambil action tertentu di state tertentu
- Nilai tinggi = action bagus
- Nilai rendah = action buruk

---

### `g` - Q-Value After Update

| Property | Value |
|----------|-------|
| **Deskripsi** | Nilai Q untuk state-action pair SETELAH update dengan Q-Learning formula |
| **Format** | Float `-10.0 sampai +10.0` |
| **Contoh** | `g:0.52` = expected reward setelah update adalah 0.52 |

**Q-Learning Update Formula**:
```
Q(s,a) = Q(s,a) + α × [reward + γ × max(Q(s',a')) - Q(s,a)]

Dimana:
- α (alpha) = learning rate (0.1)
- γ (gamma) = discount factor (0.9)
- s = state saat ini
- a = action yang diambil
- s' = state berikutnya
- max(Q(s',a')) = max Q-value di state berikutnya
```

**Interpretasi**:
- Jika `g > f` = AI belajar bahwa action ini lebih baik dari perkiraan
- Jika `g < f` = AI belajar bahwa action ini lebih buruk dari perkiraan

---

### `h` - Reward Received

| Property | Value |
|----------|-------|
| **Deskripsi** | Reward yang diterima setelah mengambil action |
| **Format** | Float |
| **Possible Values** | `+10` (makan), `-10` (mati), `+0.5` (mendekat makanan), `-0.5` (menjauh), `-0.1` (normal) |
| **Contoh** | `h:0.5` = AI mendapat reward positif karena mendekati makanan |

**Reward Table**:
| Event | Reward | Keterangan |
|-------|--------|------------|
| Eat food | `+10` | Snake berhasil makan |
| Die (wall) | `-10` | Snake nabrak tembok |
| Die (self) | `-10` | Snake nabrak diri sendiri |
| Move closer | `+0.5` | Jarak ke makanan berkurang |
| Move away | `-0.5` | Jarak ke makanan bertambah |
| Normal move | `-0.1` | Tidak ada perubahan signifikan |

---

### `i` - Is Exploring

| Property | Value |
|----------|-------|
| **Deskripsi** | Flag apakah AI sedang dalam mode exploration (random move) |
| **Format** | Binary `0` atau `1` |
| **Mapping** | `0` = Exploitation (pakai Q-table), `1` = Exploration (random) |
| **Contoh** | `i:0` = AI menggunakan Q-table untuk decide |

**Exploration vs Exploitation**:
- **Exploration (`i:1`)**: AI mencoba move random untuk discover state baru
- **Exploitation (`i:0`)**: AI menggunakan Q-table untuk pilih best action

**ε-Greedy Strategy**:
- Awal training: ε = 0.3 (30% random moves)
- Akhir training: ε = 0.05 (5% random moves)

---

### `j` - Distance to Food

| Property | Value |
|----------|-------|
| **Deskripsi** | Jarak dari kepala snake ke makanan (Manhattan distance) |
| **Format** | Integer `0-28` |
| **Formula** | `|headX - foodX| + |headY - foodY|` |
| **Contoh** | `j:7` = jarak Manhattan = 7 langkah |

**Contoh Perhitungan**:
```
Head: (7, 8)
Food: (12, 5)
Distance = |7 - 12| + |8 - 5| = 5 + 3 = 8
```

---

### `k` - Danger Level

| Property | Value |
|----------|-------|
| **Deskripsi** | Jumlah arah yang berbahaya (ada tembok atau tubuh snake) |
| **Format** | Integer `0-8` |
| **Mapping** | 8 directions: N, NE, E, SE, S, SW, W, NW |
| **Contoh** | `k:2` = ada 2 arah yang berbahaya |

**8 Danger Directions**:
```
      N
      ↑
NW ←  ·  → NE
      ↓
      S
      
SW ←  ·  → SE
      ↓
      S
```

**Bahaya = Tembok atau Tubuh Snake**:
- Jika ada tembok di arah tersebut = bahaya
- Jika ada tubuh snake di arah tersebut = bahaya

---

### `l` - Game Length

| Property | Value |
|----------|-------|
| **Deskripsi** | Jumlah total moves dalam game saat ini (sejak start) |
| **Format** | Integer `0+` |
| **Contoh** | `l:45` = game sudah berjalan 45 moves |

**Kegunaan**:
- Mengukur survival time
- Analisis: apakah AI bisa survive lebih lama seiring training?

---

### `m` - Episode Number

| Property | Value |
|----------|-------|
| **Deskripsi** | Nomor episode (game) saat ini dalam sesi training/play |
| **Format** | Integer `1+` |
| **Contoh** | `m:1523` = ini adalah game ke-1523 |

**Apa itu Episode?**:
- 1 episode = 1 permainan lengkap (start → game over)

---

## Contoh Analisis Log

### Log Line 1: Normal Move
```
[EP:1523] a(7,8) b(12,5) c:1 d:1 e:0x4F2A f:0.45 g:0.52 h:0.5 i:0 j:8 k:2 l:45
```

**Interpretasi**:
- Episode 1523
- Kepala snake di (7,8), makanan di (12,5)
- Snake sedang bergerak ke kanan (c:1), AI memutuskan tetap ke kanan (d:1)
- State hash: 0x4F2A
- Q-value naik dari 0.45 ke 0.52
- Reward +0.5 (mendekati makanan)
- Bukan exploration (i:0) → pakai Q-table
- Jarak ke makanan: 8 langkah
- Danger level: 2 (ada 2 arah berbahaya)
- Game sudah 45 moves

### Log Line 2: Eating Food
```
[EP:1523] a(12,5) b(12,5) c:1 d:1 e:0x4F2B f:0.80 g:10.45 h:10 i:0 j:0 k:3 l:46
```

**Interpretasi**:
- Episode 1523, move ke-46
- Kepala snake SAMPAI di makanan (12,5)
- Reward +10 (makan!)
- Q-value melonjak dari 0.80 ke 10.45
- Ini adalah move yang sangat bagus

### Log Line 3: Death
```
[EP:1523] a(14,5) b(8,3) c:1 d:1 e:0x4F2C f:0.30 g:-9.70 h:-10 i:0 j:8 k:5 l:47
```

**Interpretasi**:
- Episode 1523, move ke-47
- Kepala snake di (14,5) = tepi kanan
- AI memutuskan tetap ke kanan (d:1)
- Tabrak tembok! Game over
- Reward -10
- Q-value turun drastis dari 0.30 ke -9.70
- AI belajar: jangan ke tepi kalau ada bahaya

---

## Tips Analisis

### 1. Melacak Progress Training

Cari pola Q-value update:
```bash
# Lihat average reward per 100 episodes
grep "h:" .dev/ai.log | awk '{sum+=$h; count++} END {print sum/count}'
```

### 2. Mencari Kesalahan Fatal

Cari death moves:
```bash
grep "h:-10" .dev/ai.log
```

### 3. Melihat Exploration Rate

Hitung persentase exploration:
```bash
total=$(grep -c "i:" .dev/ai.log)
explore=$(grep -c "i:1" .dev/ai.log)
echo "Exploration rate: $(echo "scale=2; $explore / $total * 100" | bc)%"
```

### 4. Analisis Survival Time

Lihat average game length:
```bash
grep "l:" .dev/ai.log | awk '{sum+=$l; count++} END {print "Average game length:", sum/count}'
```

---

## File Terkait

- **Log file**: `.dev/ai.log`
- **Q-table**: `src/ai/q-table.json`
- **Training script**: `scripts/train-ai.ts`
- **Design doc**: `docs/snake-ai-design.md`
- **PRD**: `prd.md`

---

## Changelog

| Version | Tanggal | Perubahan |
|---------|---------|-----------|
| 1.0 | 22 Mar 2026 | Initial release |
