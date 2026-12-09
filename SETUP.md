# Setup local — làm đúng theo thứ tự này

Tài liệu này dành cho **thành viên mới pull code về**. Mục tiêu: mọi máy chạy được
giống nhau, không gặp lỗi khi start.

> Nếu bạn chỉ cần chạy nhanh, làm đúng 6 bước ở mục [Làm nhanh](#làm-nhanh-6-bước).

---

## Yêu cầu

| Công cụ | Phiên bản | Ghi chú |
|---------|-----------|---------|
| JDK | **17** | Spring Boot 4 cần JDK 17+ |
| Maven | tự động | Dùng `mvnw` (wrapper) trong `server/`, không cần cài |
| Node.js | **20+** | Chỉ cho frontend |
| MySQL | **8.0+** | Chạy local, không cần Docker |

Kiểm tra nhanh:

```bash
java -version     # phải ra 17 hoặc cao hơn
node --version    # phải ra v20 trở lên
mysql --version
```

---

## Làm nhanh (6 bước)

### 1. Clone code

```bash
git clone https://github.com/tdbester/SEP490_G9_CalisHealth.git
cd SEP490_G9_CalisHealth
```

Nếu bạn đã có repo và vừa có bản cập nhật:

```bash
git pull
```

### 2. Tạo file `.env` từ mẫu

```bash
cp .env.example .env
```

> **Không bỏ qua bước này.** Backend đọc `.env` ở thư mục gốc repo. Không có
> file này thì backend vẫn chạy (nhờ giá trị mặc định trong `application.yml`),
> nhưng sẽ không có key AI / Cloudinary.

### 3. (Tuỳ chọn) Điền key thật vào `.env`

File `.env` **đã có sẵn giá trị mặc định để demo chạy được ngay**:

| Biến | Mặc định trong `.env.example` | Trạng thái |
|------|-------------------------------|------------|
| `DB_USERNAME` | `root` | dùng được |
| `DB_PASSWORD` | `12345678` | dùng được (khớp `application.yml`) |
| `JWT_SECRET` | khóa demo 51 ký tự | dùng được |
| `CLOUDINARY_*` | rỗng | **rỗng = lưu media trên ổ đĩa local**, vẫn demo được |
| `GEMINI_API_KEY` | rỗng | rỗng = AI Support trả lời bằng rule nội bộ, vẫn demo được |
| `OPENAI_API_KEY` | rỗng | rỗng = AI Support dùng demo fallback |
| `MAIL_*` | rỗng | rỗng = tắt gửi mail, link kích hoạt in ra console log (vẫn demo được) |

Muốn dùng tính năng thật thì điền key vào `.env`:

```bash
# Gemini (free tier) — lấy key tại https://aistudio.google.com/apikey
GEMINI_API_KEY=AIza...

# Cloudinary — lấy ở dashboard Cloudinary
CLOUDINARY_CLOUD_NAME=...
CLOUDINARY_API_KEY=...
CLOUDINARY_API_SECRET=...

# SMTP (gmail) — dùng cho link kích hoạt tài khoản + đặt lại mật khẩu
MAIL_USERNAME=your.email@gmail.com
MAIL_PASSWORD=app-password-16-ky-tu
```

#### Gửi mail (SMTP) — chi tiết quan trọng

**Không có `MAIL_USERNAME`/`MAIL_PASSWORD` thì mail KHÔNG được gửi**, dù app vẫn
báo "Registration successful! Please check your email". Lý do: địa chỉ `From`
rỗng khiến Spring ném `MailParseException: Could not parse mail`, lỗi này bị
`EmailService` bắt và chỉ ghi ở mức `WARN` — nên **không có gói tin nào rời khỏi máy**.

Khi đó, link kích hoạt vẫn được **in ra console log của backend**:

```
===== EMAIL TO abc@dustmail.net =====
Hello Ban,
Click the link below to verify your account (valid for 24 hours):
http://localhost:5173/verify-email?token=d8dcd2de-...
=======================
```

Mở đúng link đó là kích hoạt được tài khoản — không cần SMTP.

**Cách lấy App Password của Gmail:**

1. Vào <https://myaccount.google.com/apppasswords>
2. Bật **2FA** cho tài khoản Gmail trước (bắt buộc)
3. Tạo App Password cho app "Mail" → copy chuỗi 16 ký tự
4. Dán vào `MAIL_PASSWORD` (bỏ khoảng trắng)

> ⚠️ **Không dùng mật khẩu Gmail thường** — Gmail sẽ từ chối (lỗi
> `AuthenticationFailedException: 535`).

> ⚠️ **dustmail.net KHÔNG gửi được mail.** Đó là dịch vụ email tạm thời,
> chỉ có API nhận và đọc hộp thư, không có SMTP relay outbound.
> Hãy dùng **Gmail / Outlook / Zoho** làm tài khoản **gửi**,
> còn dustmail.net dùng làm nơi **nhận** để test.

**Quan trọng:** `.env` đã được `.gitignore`, **không bao giờ commit lên Git.**
Nếu lỡ commit, sửa ngay bằng `git rm --cached .env`.

### 4. Tạo database

Backend tự tạo database và chạy migration (Flyway) khi start, nên **không cần
import file SQL nào**. Chỉ cần MySQL đang chạy và tài khoản `root` truy cập được.

Kiểm tra MySQL đã chạy chưa:

```bash
mysql -u root -p -e "SELECT 1;"
```

Nếu đổi mật khẩu root MySQL local thì sửa `DB_PASSWORD` trong `.env` cho khớp.

#### Windows — MySQL không chạy sẵn sau khi reboot

Máy cài MySQL bằng `winget` **không tự đăng ký Windows Service**, nên sau khi
restart máy (hoặc mới cài lần đầu) MySQL sẽ không chạy. Bật lại bằng PowerShell:

```powershell
# 1. Chạy nền (đóng cửa sổ terminal cũng không tắt MySQL)
Start-Process -FilePath "C:\Program Files\MySQL\MySQL Server 8.4\bin\mysqld.exe" `
  -ArgumentList "--defaults-file=C:\ProgramData\MySQL\my.ini" -WindowStyle Hidden

# 2. Đợi ~10s rồi kiểm tra đã LISTEN chưa
Get-NetTCPConnection -LocalPort 3306 -State Listen
```

> Nếu chưa có file config `C:\ProgramData\MySQL\my.ini`, cần khởi tạo MySQL
> một lần bằng `mysqld --initialize-insecure` (xem phần "Khởi tạo MySQL lần đầu").

### 5. Chạy backend

```bash
cd server
./mvnw spring-boot:run        # Windows: .\mvnw.cmd spring-boot:run
```

Lần đầu sẽ mất khoảng 30–60 giây (tải dependency + chạy 93 migration).
Thấy dòng này là thành công:

```
Started CalisHealthApplication in XX seconds
```

Kiểm tra API: <http://localhost:8080/actuator/health> → `{"status":"UP"}`

Swagger UI: <http://localhost:8080/swagger-ui.html>

### 6. Chạy frontend

Mở terminal thứ hai:

```bash
cd client
npm ci        # luôn dùng `npm ci` (không phải `npm install`) để khớp lockfile
npm run dev
```

Mở <http://localhost:5173>.

Frontend **không cần** file `.env` — nếu `VITE_API_URL` không có thì code tự mặc
định `http://localhost:8080/api` (xem `client/src/api/client.js`).

---

## Tài khoản demo có sẵn

Các tài khoản dưới đây được **seed bằng migration** nên có trên mọi máy ngay
sau khi start lần đầu (không cần import SQL thủ công).

| Email | Mật khẩu | Vai trò |
|-------|----------|---------|
| `admin@calishealth.com` | `Test@123` | ADMIN — khu vực quản trị |
| `dashboard.beginner@calishealth.com` | `123456` | MEMBER — dữ liệu mẫu dashboard |
| `dashboard.intermediate@calishealth.com` | `123456` | MEMBER — dữ liệu mẫu dashboard |
| `dashboard.advanced@calishealth.com` | `123456` | MEMBER — dữ liệu mẫu dashboard |

> Đăng ký member mới cũng được nhưng tài khoản mới sẽ **chưa có dữ liệu mẫu**
> (không có bài tập, chương trình tập, điểm leaderboard). Để demo đầy đủ thì
> dùng tài khoản seed sẵn.

---

## Xử lý sự cố

### `Access denied for user 'root'@'localhost' (using password: NO)`

Sai mật khẩu MySQL. Kiểm tra:

```bash
mysql -u root -p -e "SELECT 1;"
```

Sửa `DB_PASSWORD` trong `.env` cho khớp với mật khẩu MySQL của bạn.

> Lỗi này xảy ra khi `DB_PASSWORD` trong `.env` để **trống** — biến rỗng sẽ ghi
> đè giá trị mặc định trong `application.yml`.

### `WeakKeyException: The specified key byte array is 0 bits`

`JWT_SECRET` trong `.env` để trống. Sửa thành:

```
JWT_SECRET=clh-demo-secret-key-please-change-this-32-chars-min
```

### App start nhưng đăng nhập lỗi 500

Thường do `JWT_SECRET` rỗng (xem trên) hoặc MySQL không truy cập được.

### Đăng ký xong không nhận được mail kích hoạt

Kiểm tra log backend, tìm dòng `===== EMAIL TO ... =====`:

- **Có dòng `EMAIL TO` nhưng kèm `WARN ... Failed to send mail: Could not parse mail`**
  → `MAIL_USERNAME` đang **rỗng** trong `.env`. Không có gói tin nào được gửi đi.
  Sửa: điền `MAIL_USERNAME` + `MAIL_PASSWORD` (App Password) rồi **restart backend**.
  Tạm thời vẫn kích hoạt được bằng link in trong console log.

- **Không có dòng `EMAIL TO` nào** → request chưa tới `EmailService`.
  Kiểm tra backend đã start chưa và xem log có lỗi gì.

- **Có `WARN ... AuthenticationFailedException: 535`** → sai mật khẩu.
  Gmail không nhận mật khẩu thường, phải dùng **App Password**.

- **Có `WARN ... Connection refused` / `timeout`** → sai `MAIL_HOST`/`MAIL_PORT`,
  hoặc máy chặn port 587. Test bằng:
  ```powershell
  Test-NetConnection smtp.gmail.com -Port 587
  ```

- **Không tìm thấy dòng log `EMAIL TO`** → đang chạy nhầm instance cũ,
  hoặc backend chưa restart sau khi sửa `.env`. Phải restart backend
  (`.env` chỉ được đọc lúc start).

> Link kích hoạt có hạn **24 giờ** và chỉ dùng được **1 lần**.
> Đăng ký lại nếu hết hạn: dùng `/api/auth/forgot-password` để lấy link reset.

### `/actuator/health` trả 503 dù app vẫn chạy

Đã được xử lý trong code (xem `server/src/main/java/com/calishealth/config/MailHealthIndicator.java`).
Trường hợp này xảy ra khi SMTP chưa cấu hình — `MailHealthIndicator` mặc định của
Spring Boot đánh dấu DOWN. App đã có indicator riêng: chưa cấu hình SMTP thì báo
UP (vì chức năng gửi mail có fallback sang console log).

Nếu vẫn thấy 503, kiểm tra MySQL:

```bash
curl http://localhost:8080/actuator/health
```

### `Port 8080 was already in use`

Có instance khác đang chạy. Đóng cửa sổ terminal cũ, hoặc đổi port:

```bash
cd server
./mvnw spring-boot:run -Dspring-boot.run.arguments=--server.port=8081
```

Nhớ sửa `VITE_API_URL` trong `client/.env.local` cho khớp port mới.

### Lỗi `Failed to obtain connection from database` khi chạy test

Test suite cần MySQL thật (không dùng H2 vì SQL migration viết cho MySQL).
Đảm bảo MySQL đang chạy trước khi chạy test.

### Frontend báo lỗi kết nối API

- Backend đã chạy chưa? Kiểm tra <http://localhost:8080/actuator/health>
- Port có khớp không? Mặc định frontend gọi `http://localhost:8080/api`.

### Frontend báo `Cannot find module 'tailwindcss'` (hoặc Vite không khởi động)

`node_modules` cũ hơn `package.json` (thường do pull code mà chưa cài lại).
Chạy lại bằng `npm ci` (xoá và cài đúng theo lockfile):

```bash
cd client
npm ci
npm run dev
```

Nếu vẫn lỗi, xoá cache Vite rồi chạy lại:

```bash
rm -rf client/node_modules/.vite
npm run dev
```

### Lỗi `Validate failed: Migrations have failed validation`

```
Detected applied migration not resolved locally: 40.
```

Xảy ra khi DB của bạn được tạo từ một commit **cũ hơn** — lúc đó `V40` đến `V43`
còn tồn tại trong repo, sau này đã bị gộp lại thành `V50`–`V53` (commit `9eab80d`).
Flyway thấy DB có version 40 nhưng trong code hiện tại không còn file `V40` nên
validate fail và app không start.

Cách xử lý nhanh nhất — **xoá DB để Flyway dựng lại từ đầu** (mất dữ liệu local):

```bash
mysql -u root -p -e "DROP DATABASE calishealth; CREATE DATABASE calishealth;"
```

Rồi start lại backend — Flyway sẽ chạy lại toàn bộ 93 migration.

> Nếu bạn cần giữ dữ liệu: dùng `flyway repair` để xoá các bản ghi history
> không còn khớp, rồi chạy lại các migration còn thiếu:
> ```bash
> cd server
> .\mvnw.cmd flyway:repair
> ```

### Muốn xoá sạch DB để chạy lại từ đầu

```bash
mysql -u root -p -e "DROP DATABASE calishealth; CREATE DATABASE calishealth;"
```

Lần start sau Flyway tự chạy lại toàn bộ 93 migration.

---

## Chạy test

```bash
cd server
./mvnw test          # Windows: .\mvnw.cmd test
```

Cần MySQL đang chạy. Test hiện có **2311 test**.

Frontend:

```bash
cd client
npm run test:tracker
```

### Xem độ phủ test (coverage)

Backend đã cấu hình **JaCoCo** trong `server/pom.xml`:

```bash
cd server
.\mvnw.cmd test              # -> sinh target/jacoco.exec + target/site/jacoco/index.html
```

Mở báo cáo HTML: `server/target/site/jacoco/index.html`.

Trong IntelliJ IDEA: chạy test → tab **Coverage** hiển thị % phủ theo từng dòng/class.
> Nếu tab Coverage trống, kiểm tra Run Configuration có bật agent JaCoCo hay chưa.

Frontend hiện **chưa** có coverage (chỉ có script `npm run test:tracker`).

---

## Vì sao lỗi này không lặp lại nữa

Repo này **không dùng GitHub Actions (CI)**. Chất lượng được bảo đảm thủ công:
điều kiện tối thiểu trước khi push là

```bash
cd server && ./mvnw test        # 2311 test backend, cần MySQL đang chạy
cd client && npm ci && npm run build
```

Lưu ý cho môi trường Linux/CI khác: `server/mvnw` phải có quyền thực thi
(`git update-index --chmod=+x server/mvnw`), nếu không sẽ báo `./mvnw: Permission denied`.
Với `npm`, luôn dùng `npm ci` để bắt lỗi lockfile lệch với `package.json`
(`npm install` sẽ tự vá và che mất lỗi này).
