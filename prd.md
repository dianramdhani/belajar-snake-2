# Product Requirements Document: Snake AI dengan Q-Learning

**Project**: Belajar-Snack  
**Version**: 1.0  
**Tanggal**: 22 Maret 2026  
**Status**: Approved for Implementation

---

## 1. Executive Summary

Game Snake klasik dengan AI yang menggunakan **Q-Learning** untuk belajar bermain secara mandiri. AI akan di-training selama **10 menit** untuk menghasilkan pergerakan yang optimal dan terlihat seperti manusia (tidak monoton). Sistem logging otomatis akan mencatat setiap pergerakan AI untuk analisis.

---

## 2. Product Overview

### 2.1 Tujuan
- Membuat game Snake yang dapat dimainkan secara manual atau diotomasi oleh AI
- AI belajar melalui Q-Learning dengan training 10 menit
- AI bergerak seperti manusia (tidak monoton, tidak hanya menyisir kolom/baris)
- Logging otomatis untuk analisis AI behavior

### 2.2 Scope
- **Platform**: Full frontend (React + TypeScript + Vite)
- **Grid size**: 15×15
- **Game speed**: 30 move/detik (play mode)
- **Training speed**: Maximize (20.000-50.000 episodes/detik)
- **AI method**: Q-Learning dengan full state representation

---

## 3. Functional Requirements

### 3.1 Game Engine

| ID | Requirement | Priority |
|----|-------------|----------|
| F1 | Grid 15×15 dengan koordinat (0-14, 0-14) | Must Have |
| F2 | Snake dapat bergerak 4 arah (up, down, left, right) | Must Have |
| F3 | Makanan muncul random di posisi kosong | Must Have |
| F4 | Snake tumbuh 1 unit saat makan | Must Have |
| F5 | Game over jika snake menabrak tembok atau diri sendiri | Must Have |
| F6 | Score: +1 per makanan yang dimakan | Must Have |
| F7 | Game loop: 30 move/detik (33ms per frame) | Must Have |
| F8 | Kontrol manual dengan arrow keys | Must Have |
| F9 | Toggle: Manual Mode ↔ AI Mode | Must Have |

### 3.2 Q-Learning AI

| ID | Requirement | Priority |
|----|-------------|----------|
| A1 | State representation: full state (~50.000 states) | Must Have |
| A2 | State components: headX, headY, direction, foodX, foodY, danger_mask (8 directions) | Must Have |
| A3 | Actions: 4 (up, down, left, right) | Must Have |
| A4 | Reward system: makan (+10), mati (-10), mendekat makanan (+0.5), normal move (-0.1) | Must Have |
| A5 | Learning rate (α): 0.1 | Should Have |
| A6 | Discount factor (γ): 0.9 | Should Have |
| A7 | Exploration rate (ε): 0.3 → 0.05 (decay) | Should Have |
| A8 | Q-table disimpan sebagai JSON file | Must Have |
| A9 | Load Q-table saat game start | Must Have |
| A10 | AI memilih action berdasarkan Q-value tertinggi | Must Have |

### 3.3 Training Script

| ID | Requirement | Priority |
|----|-------------|----------|
| T1 | Script terpisah: `scripts/train-ai.ts` | Must Have |
| T2 | Jalan di Node.js (bukan browser) | Must Have |
| T3 | Training duration: 10 menit (bukan fixed episodes) | Must Have |
| T4 | Target speed: maximize (20.000-50.000 episodes/detik) | Must Have |
| T5 | No rendering (pure simulation) | Must Have |
| T6 | Progress logging ke console setiap 10.000 episodes | Should Have |
| T7 | Checkpoint saving setiap 2 menit | Should Have |
| T8 | Auto-validation: 100 test games setelah training | Must Have |
| T9 | Validation report: average score, max score, death causes | Must Have |
| T10 | Export Q-table ke `src/ai/q-table.json` | Must Have |

### 3.4 Logging System (Dev Mode)

| ID | Requirement | Priority |
|----|-------------|----------|
| L1 | Log file: `.dev/ai.log` | Must Have |
| L2 | Compact variable names (a, b, c, ...) untuk minimize file size | Must Have |
| L3 | Log setiap move AI dengan format: `[EP:{episode}] a(x,y) b(x,y) c:dir d:action e:hash f:q_before g:q_after h:reward i:explore j:dist k:danger l:length m:ep_num` | Must Have |
| L4 | Glossary file: `docs/glossary-log.md` dengan penjelasan setiap variabel | Must Have |
| L5 | Logger hanya aktif di dev mode | Must Have |
| L6 | Auto-flush log setiap 100 moves | Should Have |

### 3.5 User Interface

| ID | Requirement | Priority |
|----|-------------|----------|
| U1 | Render grid 15×15 dengan visual yang jelas | Must Have |
| U2 | Snake dengan warna berbeda untuk head dan body | Must Have |
| U3 | Makanan dengan visual menarik | Must Have |
| U4 | Score display (real-time) | Must Have |
| U5 | Toggle button: Manual/AI mode | Must Have |
| U6 | Start/Restart button | Must Have |
| U7 | Speed control (opsional) | Nice to Have |
| U8 | Training progress UI (jika training dari browser) | Nice to Have |

---

## 4. Non-Functional Requirements

### 4.1 Performance

| ID | Requirement | Target |
|----|-------------|--------|
| N1 | Game loop speed | 30 move/detik (±2ms tolerance) |
| N2 | Training speed | 20.000+ episodes/detik |
| N3 | Q-table load time | < 500ms |
| N4 | AI decision time | < 5ms per move |
| N5 | Log file size | < 10MB per sesi dev |

### 4.2 Scalability

| ID | Requirement | Target |
|----|-------------|--------|
| S1 | Q-table file size | < 5MB (dengan 50.000 states) |
| S2 | Memory usage (browser) | < 100MB |
| S3 | Log rotation | Max 10MB, auto-archive |

### 4.3 Reliability

| ID | Requirement | Target |
|----|-------------|--------|
| R1 | AI tidak crash saat Q-value tidak ditemukan | Fallback ke random move |
| R2 | Game tidak freeze saat training | Training di script terpisah |
| R3 | Log write tidak block game loop | Async/batched writing |

### 4.4 Maintainability

| ID | Requirement | Target |
|----|-------------|--------|
| M1 | Code coverage (tests) | > 70% |
| M2 | TypeScript strict mode | Enabled |
| M3 | ESLint | No errors/warnings |

---

## 5. Technical Specifications

### 5.1 State Encoding

```typescript
State = {
  headX: number (0-14),
  headY: number (0-14),
  direction: number (0-3: up/right/down/left),
  foodX: number (0-14),
  foodY: number (0-14),
  dangerMask: number (0-255: 8-bit binary untuk 8 directions)
}

// State hash untuk Q-table lookup
stateHash = `${headX},${headY},${direction},${foodX},${foodY},${dangerMask}`
```

### 5.2 Q-Table Structure

```json
{
  "metadata": {
    "trainingDate": "2026-03-22T10:00:00Z",
    "episodes": 287453,
    "gridSize": 15,
    "trainingDuration": "10m 2s"
  },
  "qTable": {
    "7,7,1,12,5,0": [0.45, 0.62, 0.31, 0.18],
    "7,8,1,12,5,2": [0.52, 0.71, 0.29, 0.15],
    ...
  }
}
```

### 5.3 Log Variables Glossary

| Variable | Description | Type | Example |
|----------|-------------|------|---------|
| `a` | Snake head position (x,y) | Tuple | `(7,8)` |
| `b` | Food position (x,y) | Tuple | `(12,5)` |
| `c` | Current direction | 0-3 | `1` (right) |
| `d` | Chosen action | 0-3 | `1` (right) |
| `e` | State hash | Hex string | `0x4F2A` |
| `f` | Q-value before update | Float | `0.45` |
| `g` | Q-value after update | Float | `0.52` |
| `h` | Reward received | Float | `0.5` |
| `i` | Is exploring (random move) | 0/1 | `0` |
| `j` | Distance to food (Manhattan) | Int | `7` |
| `k` | Danger level (0-8) | Int | `2` |
| `l` | Game length (moves in this game) | Int | `45` |
| `m` | Episode number | Int | `1523` |

### 5.4 Reward System

| Event | Reward |
|-------|--------|
| Eat food | +10 |
| Die (wall/self) | -10 |
| Move closer to food | +0.5 |
| Move away from food | -0.5 |
| Normal move | -0.1 |

### 5.5 Training Parameters

| Parameter | Value |
|-----------|-------|
| Learning rate (α) | 0.1 |
| Discount factor (γ) | 0.9 |
| Exploration rate (ε) start | 0.3 |
| Exploration rate (ε) end | 0.05 |
| ε decay | Linear over 10 menit |
| Training duration | 10 menit |
| Validation games | 100 |

---

## 6. File Structure

```
belajar-snake/
├── prd.md                      # This file
├── docs/
│   ├── snake-ai-design.md      # Design specification
│   └── glossary-log.md         # Log variables explanation
├── scripts/
│   └── train-ai.ts             # Training script (Node.js)
├── src/
│   ├── ai/
│   │   ├── q-table.json        # Generated Q-table (gitignored, generated)
│   │   ├── QLearningAgent.ts   # AI agent logic
│   │   └── stateEncoder.ts     # State encoding utilities
│   ├── components/
│   │   ├── GameBoard.tsx       # Grid renderer
│   │   ├── Snake.tsx           # Snake component
│   │   ├── Food.tsx            # Food component
│   │   └── GameStats.tsx       # Score & stats display
│   ├── game/
│   │   ├── types.ts            # TypeScript types
│   │   └── gameLogic.ts        # Game mechanics
│   ├── logger/
│   │   └── devLogger.ts        # Dev mode logger
│   ├── App.tsx                 # Main component
│   └── main.tsx                # Entry point
├── .dev/
│   └── ai.log                  # Generated log file (gitignored)
└── vite.config.ts              # Vite config (with logger plugin)
```

---

## 7. User Stories

### 7.1 Player (Manual Mode)

**US1**: Sebagai player, saya ingin bermain Snake dengan kontrol arrow keys  
**US2**: Sebagai player, saya ingin melihat score real-time  
**US3**: Sebagai player, saya ingin restart game dengan 1 klik  

### 7.2 Observer (AI Mode)

**US4**: Sebagai observer, saya ingin melihat AI bermain otomatis  
**US5**: Sebagai observer, saya ingin AI bergerak seperti manusia (tidak monoton)  
**US6**: Sebagai observer, saya ingin toggle antara Manual/AI mode  

### 7.3 Developer

**US7**: Sebagai developer, saya ingin melihat log pergerakan AI untuk analisis  
**US8**: Sebagai developer, saya ingin log file kecil dan efisien  
**US9**: Sebagai developer, saya ingin re-train AI dengan 1 command  

---

## 8. Acceptance Criteria

### 8.1 Game Engine

- [ ] Snake dapat dikontrol dengan arrow keys (manual mode)
- [ ] Game over saat menabrak tembok atau diri sendiri
- [ ] Makanan spawn random di posisi kosong
- [ ] Score bertambah +1 per makanan
- [ ] Game loop stabil di 30 move/detik

### 8.2 AI System

- [ ] AI dapat bermain otomatis (AI mode)
- [ ] Q-table di-load dari `src/ai/q-table.json`
- [ ] AI memilih action berdasarkan Q-value tertinggi
- [ ] Fallback ke random move jika state tidak ada di Q-table

### 8.3 Training

- [ ] Training script jalan di Node.js
- [ ] Training duration: 10 menit (±10 detik)
- [ ] Q-table di-ekspor ke `src/ai/q-table.json`
- [ ] Validation report ditampilkan setelah training
- [ ] Validation: 100 games dengan average score > 10

### 8.4 Logging

- [ ] Log file terbuat di `.dev/ai.log` saat dev mode
- [ ] Format log menggunakan compact variables (a, b, c...)
- [ ] Glossary tersedia di `docs/glossary-log.md`
- [ ] Log tidak mengambat performa game (< 5ms overhead)

---

## 9. Out of Scope

- Multiplayer mode
- Leaderboard/online features
- Custom grid sizes (fixed 15×15)
- Power-ups atau game modes lain
- Mobile touch controls
- Sound effects/music

---

## 10. Risks & Mitigation

| Risk | Impact | Probability | Mitigation |
|------|--------|-------------|------------|
| Q-table file terlalu besar | High | Medium | Quantize values, compress JSON |
| Training terlalu lama | Medium | Low | Optimize state encoding, batch updates |
| AI tidak converge | High | Medium | Tuning hyperparameters, increase training time |
| Log file membengkak | Low | High | Rotate log, batch write, max size limit |
| Browser performance drop | Medium | Low | Optimize React renders, use memoization |

---

## 11. Success Metrics

| Metric | Target | Measurement |
|--------|--------|-------------|
| AI average score (validation) | > 20 | Validation report |
| AI max score (validation) | > 50 | Validation report |
| Game loop stability | 30 ± 2 FPS | Dev tools performance tab |
| Training completion | 10 menit | Console timer |
| Log file size (per sesi) | < 10MB | File system check |
| Q-table load time | < 500ms | Performance.now() |

---

## 12. Glossary

| Term | Definition |
|------|------------|
| **Episode** | Satu permainan lengkap (start sampai game over) |
| **Q-Table** | Tabel yang menyimpan Q-values untuk setiap state-action pair |
| **Q-Value** | Expected reward untuk mengambil action tertentu di state tertentu |
| **State** | Representasi kondisi game saat ini |
| **Exploration (ε)** | Probabilitas AI mengambil random move (bukan Q-table move) |
| **Exploitation** | AI memilih action dengan Q-value tertinggi |
| **Danger Mask** | 8-bit binary yang menunjukkan arah berbahaya (tembok/ekor) |
| **Manhattan Distance** | Jarak |x1-x2| + |y1-y2| (tanpa diagonal) |

---

## 13. Approval

| Role | Name | Status | Date |
|------|------|--------|------|
| Product Owner | - | Pending | - |
| Tech Lead | - | Pending | - |
| Developer | - | Pending | - |

---

**Next Steps**:
1. [ ] Review & approve PRD
2. [ ] Create detailed design document (`docs/snake-ai-design.md`)
3. [ ] Create implementation plan
4. [ ] Start development
