# Worker phan tich video demo (MediaPipe headless)

Worker nay quet video demo bang **Google MediaPipe Pose Landmarker** chay trong
headless Chrome, trich xuat quy dao 3D cua nguoi, tach rep, tinh goc dai dien,
roi **tu dong luu** vao DB qua API cua server.

Ket qua **khop 100%** voi thao tac quet thu cong cua Content Manager, vi
worker dung DUNG:
- cung model (`pose_landmarker_heavy.task`),
- cung thu muc wasm,
- cung ham phan tich (`client/src/utils/demoAnalysis.js`).

## Vì sao phải có worker?

MediaPipe Tasks Vision la thu vien WASM chay trong **trinh duyet** — khong co
binding Java chinh thuc. Neu muoi phan tich video **khong can nguoi dung**,
phai co mot browser thuc su render video. Worker la headless Chrome dang chay
nen khong can mo cua so kinh, khong can nguoi dung.

## Cach chay

```bash
cd server/analysis-worker
npm install

# 1) Quet TAT CA video demo con thieu quy dao tham chieu (batch)
npm run scan

# 2) Quet rieng mot vai bai
npm run scan -- --codes=EX_239,EX_240

# 3) CHE DO TU DONG: poll API moi 60s, tu quet moi khi co bai tap moi
npm run scan:watch
```

Bien moi truong:

| Bien | Mac dinh | Y nghia |
|---|---|---|
| `API_BASE` | `http://localhost:8080` | Dia chi server |
| `API_EMAIL` / `API_PASSWORD` | `contentmanager@calishealth.com` / `Test@123` | Tai khoan Content Manager de dang nhap |
| `API_TOKEN` | — | Token JWT co san, dung thay cho dang nhap |
| `WORKER_CONCURRENCY` | `4` | So video quet song song |
| `CLIENT_DIR` | `../../client` | Thu muc client (model + wasm + code phan tich) |
| `WATCH_INTERVAL_MS` | `60000` | Chu ky poll trong `--watch` |
| `CHROME_PATH` | — | Duong dan `chrome.exe` neu khong o vi tri mac dinh |

## Luu dong chay

1. Worker dang nhap API (`POST /api/auth/login`) -> lay JWT.
2. `GET /api/content/exercises` -> danh sach bai co video demo va
   `hasReference = false` (chua co quy dao tham chieu).
3. Voi tung video: mo tab Chrome, nap video voi `crossorigin="anonymous"`
   (bat buoc — video khong CORS se lam WebGL nem `SecurityError`), seek tung
   moc thoi gian 12 fps, goi `detectForVideo`.
4. `analyzeDemoFrames` (cung ham voi client) tach rep + tinh goc.
5. Worker goi `POST /api/content/exercises/{code}/demo-analysis` de luu quy dao,
   roi `POST /api/content/exercises/{code}/demo-reference` de bat co
   `hasReference = true` (bat cham diem theo demo).

## Hai luu y ky thuat quan trong

**1. Delegate phai la `CPU`, khong phai `GPU`.**

 tren may khong co GPU that (CI, may ao, may van phong), `delegate: "GPU"` chay
qua software rendering (SwiftShader) va **cham hon CPU ~11 lan**:

| Delegate | median/frame | p90 |
|---|---|---|
| `CPU` | **168 ms** | 200 ms |
| `GPU` (SwiftShader) | 1854 ms | 1894 ms |

**2. Seek phai dung `seeked` + `readyState >= 2`, KHONG dung
`requestVideoFrameCallback`.**

Headless Chrome khong co display/compositor nen **khong render frame** ->
`requestVideoFrameCallback` khong bao gio chay -> moi frame treo 800ms (video
30s = 4 phút). Dung `seeked` thi seek chi mat ~5-7ms.

## Che do `--watch` (tu dong luu bai tap moi)

Khi co nguoi tao bai tap moi tren he thong (Content Manager tai video demo,
hoac member tao bai cua rieng), worker:

1. Poll `GET /api/content/exercises` moi `WATCH_INTERVAL_MS`.
2. Tim bai co `demoVideoUrl` nhung `hasReference = false`.
3. Quet video, luu quy dao tham chieu, bat co cham diem theo demo.

Bai quet that bai (video khong co nguoi, etc.) duoc ghi vao `worker-state.json`
de worker khong thu lai lien tuc.

> **Luu y:** video demo cua member deu la video cua chinh ho -> he thong tu
> kich hoat cham diem theo demo ngay (khong can Content Manager duyet lai),
> dung nhu `POST /api/member/demo-reference/analysis` dang lam.

## File trong thu muc

| File | Vai tro |
|---|---|
| `scan-videos.mjs` | Driver chinh: chay batch / watch, goi API luu ket qua |
| `static-server.mjs` | May chu tinh phuc vu model, wasm, code phan tich cua client |
| `static/worker-page.js` | Trang trong trinh duyet: nap MediaPipe, quet video |
| `static/index.html` | Trang entry cua worker |
| `worker-state.json` | Trang thai bai da quet that bai (tu sinh) |
