/*
 * Nội dung trang tài liệu API đối tác (/api-docs).
 * Bản chữ đầy đủ nằm ở nestjs-boilerplate/docs/partner-api/README.md;
 * sửa API thì sửa cả hai nơi.
 *
 * Mỗi mục là một "page" (chỉ có nội dung) hoặc một "endpoint" (có method,
 * path, tham số và ví dụ). app.js dựng HTML và code mẫu từ dữ liệu này.
 */
(function () {
  'use strict';

  // ------------------------------------------------------------ dữ liệu mẫu

  var ORDER_NO = 'PTN-261129103748564-XDGDEQ';
  var ICCID = '8985200001234567890';

  var PLAN = {
    id: 10242,
    code: 'jp-100mb-7days-fixed-es',
    name: 'Japan (Nhật Bản) - Total 100 MB - 7 days',
    coverage: 'country',
    destination: { name: 'Nhật Bản', countryCode: 'JP', flagUrl: 'https://esim.vn/flags/JP.svg' },
    region: null,
    dataMb: 100,
    isUnlimited: false,
    planType: 'fixed',
    durationDays: 7,
    isDayPass: false,
    supportsTopup: true,
    topupKind: 'topup',
    hasCallSms: false,
    sms: null,
    call: null,
    kycRequired: false,
    hotspot: true,
    hotspotAllowance: '100MB',
    speed: '3G/4G/5G',
    throttleSpeed: null,
    network: 'NTT docomo, KDDI/au, SoftBank',
    apn: 'mobile.three.com.hk',
    validityStart: 'installation',
    dailyReset: { policy: 'rolling_24h', utcOffset: null },
    tiktokAndAi: false,
    appSupport: { tiktokIos: true, tiktokAndroid: false, chatGpt: true },
    activationDeadline: '2027-06-10',
    stockAvailable: null,
    isCheapest: true,
    refundable: true,
    price: {
      agentVnd: 8000,
      suggestedRetailVnd: 13000,
      listVnd: 58000,
      agentUsd: 0.31,
      suggestedRetailUsd: 0.5,
    },
    purchasable: true,
  };

  var ESIM_PLAN = {
    id: 10242,
    code: 'jp-100mb-7days-fixed-es',
    name: 'Japan (Nhật Bản) - Total 100 MB - 7 days',
    coverage: 'country',
    destination: { name: 'Nhật Bản', countryCode: 'JP' },
    planType: 'fixed',
    dataMb: 100,
    isUnlimited: false,
    durationDays: 7,
    supportsTopup: true,
    topupKind: 'topup',
    network: 'NTT docomo, KDDI/au, SoftBank',
    speed: '3G/4G/5G',
    throttleSpeed: null,
    sms: null,
    call: null,
    kycRequired: false,
    hotspot: true,
    hotspotAllowance: '100MB',
    validityStart: 'installation',
    dailyReset: null,
    refundable: true,
  };

  var ESIM = {
    iccid: ICCID,
    status: 'sold',
    orderNumber: ORDER_NO,
    externalRef: 'WEB-100045',
    recipientEmail: 'khach@example.com',
    plan: ESIM_PLAN,
    price: { agentVnd: 8000, suggestedRetailVnd: 13000 },
    install: {
      smdpAddress: 'rsp.example-smdp.com',
      activationCode: 'K2-1ABCD-23EFGH',
      lpa: 'LPA:1$rsp.example-smdp.com$K2-1ABCD-23EFGH',
      qrCodeUrl: 'https://api.esim.vn/api/v1/esims/734/qrcode?token=fab01762-…',
      appleInstallUrl:
        'https://esimsetup.apple.com/esim_qrcode_provisioning?carddata=LPA:1$rsp.example-smdp.com$K2-1ABCD-23EFGH',
      androidInstallUrl:
        'https://esimsetup.android.com/esim_qrcode_provisioning?carddata=LPA:1$rsp.example-smdp.com$K2-1ABCD-23EFGH',
      apn: null,
    },
    usage: { usedMb: null, totalMb: 100, updatedAt: '2026-11-29T03:37:50.002Z' },
    device: { eid: null, model: null },
    phoneNumber: null,
    roaming: null,
    openReport: null,
    createdAt: '2026-11-29T03:37:50.002Z',
    activatedAt: null,
    expiresAt: null,
  };

  var ESIM_2 = JSON.parse(JSON.stringify(ESIM));
  ESIM_2.iccid = '8985200001234567891';
  ESIM_2.install.activationCode = 'K2-9WXYZ-45KLMN';
  ESIM_2.install.lpa = 'LPA:1$rsp.example-smdp.com$K2-9WXYZ-45KLMN';

  var ORDER_ITEM = {
    itemId: 786,
    planId: 10242,
    planCode: 'jp-100mb-7days-fixed-es',
    planName: 'Japan (Nhật Bản) - Total 100 MB - 7 days',
    days: null,
    quantity: 2,
    unitPriceVnd: 8000,
    totalVnd: 16000,
    suggestedRetailUnitVnd: 13000,
    suggestedRetailTotalVnd: 26000,
    esimCount: 2,
    plan: ESIM_PLAN,
    provisioning: null,
  };

  function order(extra) {
    var o = {
      orderNumber: ORDER_NO,
      externalRef: 'WEB-100045',
      type: 'esim',
      status: 'completed',
      source: 'api',
      currency: 'VND',
      totalVnd: 16000,
      refundedVnd: 0,
      quantity: 2,
      esimCount: 2,
      recipientEmail: 'khach@example.com',
      topup: null,
      createdAt: '2026-11-29T03:37:48.578Z',
      updatedAt: '2026-11-29T03:37:50.120Z',
      suggestedRetailTotalVnd: 26000,
      refunds: [],
      provisioning: null,
      items: [ORDER_ITEM],
      esims: [ESIM, ESIM_2],
    };
    for (var k in extra) o[k] = extra[k];
    return o;
  }

  var ORDER_SUMMARY = order({});
  delete ORDER_SUMMARY.items;
  delete ORDER_SUMMARY.esims;
  delete ORDER_SUMMARY.suggestedRetailTotalVnd;
  delete ORDER_SUMMARY.refunds;
  delete ORDER_SUMMARY.provisioning;

  function apiError(code, message, details, rid) {
    return {
      error: { code: code, message: message, details: details === undefined ? null : details },
      requestId: rid || 'req_354a608df79e4e068ddc045d',
    };
  }

  var WEBHOOK = {
    id: 12,
    mode: 'live',
    url: 'https://shop-cua-ban.vn/webhooks/esim',
    events: ['order.completed', 'esim.ready'],
    description: 'Máy chủ web chính',
    isActive: true,
    disabledReason: null,
    failureStreak: 0,
    createdAt: '2026-11-29T04:10:00.000Z',
    updatedAt: '2026-11-29T04:10:00.000Z',
  };

  var EVENT = {
    id: 'evt_8RkQ2mZ0xVb4N7cT1yW5sA3d',
    type: 'esim.ready',
    mode: 'live',
    createdAt: '2026-11-29T03:39:30.114Z',
    data: { esim: ESIM },
  };

  // ------------------------------------------------------------ lỗi dùng chung

  var AUTH_ERRORS = ['missing_api_key', 'invalid_api_key', 'key_revoked', 'api_not_enabled', 'ip_not_allowed', 'rate_limited'];

  // ------------------------------------------------------------ nội dung

  var D = {
    title: 'Tài liệu API đối tác esim.vn',
    version: 'Phiên bản 1 · cập nhật 29/11/2026',
    base: 'https://api.esim.vn/api/v1/partner-api',
    samples: { orderNumber: ORDER_NO, iccid: ICCID },
    groups: [],
  };

  // ========================================================= Giới thiệu

  D.groups.push({
    id: 'tong-quan',
    title: null,
    items: [
      {
        id: 'gioi-thieu',
        kind: 'page',
        title: 'Giới thiệu',
        heading: 'API đối tác esim.vn',
        html:
          '<p>API cho đối tác phân phối bán eSIM esim.vn ngay trên website hay phần mềm của mình: lấy bảng giá đại lý, đặt eSIM, trả QR cho khách, nạp thêm data (topup) và nhận thông báo khi trạng thái đơn thay đổi.</p>' +
          '<p>Tiền đặt hàng trừ vào <b>ví ký quỹ</b> của bạn trên esim.vn, đúng giá đại lý bạn đang thấy trong Cổng đối tác. API và Cổng đối tác dùng chung một ví, một bảng giá, một danh sách đơn. Đơn đặt qua API hiện trong mục "Đơn hàng" của Cổng, và ngược lại.</p>' +
          '<h3>Bắt đầu nhanh</h3>' +
          '<ol>' +
          '<li><b>Xin mở API.</b> API mặc định đang tắt. Nhắn esim.vn qua mục Hỗ trợ trong Cổng đối tác để được bật. Chỉ đối tác phân phối (mua bằng ví ký quỹ) mới dùng được.</li>' +
          '<li><b>Tạo key thử nghiệm.</b> Cổng đối tác → <b>Kết nối API</b> → <b>Tạo key</b> → chọn <b>Thử nghiệm (sandbox)</b>. Key chỉ hiện đầy đủ một lần, dạng <code>esk_test_9fK2mQ1x…</code>.</li>' +
          '<li><b>Gọi thử</b> lệnh <a href="#ping">GET /ping</a> bằng đoạn mã bên phải.</li>' +
          '<li><b>Đặt một đơn sandbox</b> bằng <a href="#tao-don">POST /orders</a>. Đơn sandbox xong ngay, trả eSIM giả có đủ mã kích hoạt để bạn dựng màn hình QR.</li>' +
          '<li>Khi mọi thứ chạy ổn, tạo key thật <code>esk_live_…</code> và đổi key trong cấu hình. Không phải sửa dòng code nào khác.</li>' +
          '</ol>' +
          '<div class="note warn">Lưu key trong biến môi trường trên máy chủ. Đừng đặt key trong JavaScript chạy trên trình duyệt hay trong app điện thoại: ai có key là tiêu được tiền trong ví.</div>' +
          '<h3>Địa chỉ</h3>' +
          '<table><thead><tr><th>Môi trường</th><th>Base URL</th></tr></thead><tbody>' +
          '<tr><td>Chính thức và sandbox</td><td><code>https://api.esim.vn/api/v1/partner-api</code></td></tr>' +
          '</tbody></table>' +
          '<p>Sandbox và chính thức dùng <b>chung một địa chỉ</b>. Loại key quyết định bạn đang ở đâu:</p>' +
          '<table><thead><tr><th>Key</th><th>Môi trường</th><th>Tiền</th><th>eSIM</th></tr></thead><tbody>' +
          '<tr><td><code>esk_live_…</code></td><td>Thật</td><td>Trừ ví ký quỹ</td><td>Cấp eSIM thật</td></tr>' +
          '<tr><td><code>esk_test_…</code></td><td>Sandbox</td><td>Ví ảo 100.000.000 đ</td><td>eSIM giả, không gọi nhà mạng</td></tr>' +
          '</tbody></table>' +
          '<p>Mỗi response có header <code>X-Esim-Mode: live</code> hoặc <code>X-Esim-Mode: test</code> để bạn kiểm tra lại. Ô <b>Môi trường</b> ở đầu trang đổi key trong mọi đoạn mã mẫu.</p>' +
          '<h3>Quy ước dữ liệu</h3>' +
          '<ul>' +
          '<li>Tiền là số nguyên <b>đồng Việt Nam</b>. Trường kết thúc bằng <code>Vnd</code> là đồng, <code>Usd</code> là đô la (chỉ để tham khảo).</li>' +
          '<li>Thời gian theo ISO 8601, múi giờ UTC: <code>2026-11-29T03:32:07.577Z</code>.</li>' +
          '<li>Dung lượng tính bằng MB. Gói không giới hạn có <code>isUnlimited: true</code>.</li>' +
          '<li>Mã quốc gia trong tên gói theo ISO 3166-1 alpha-2.</li>' +
          '</ul>' +
          '<h3>Giới hạn tần suất</h3>' +
          '<p>Tính riêng cho từng key, theo cửa sổ 1 phút. Chi tiết ở <a href="#quy-uoc">Quy ước chung</a>.</p>' +
          '<table><thead><tr><th>Nhóm</th><th>Giới hạn</th><th>Gồm</th></tr></thead><tbody>' +
          '<tr><td><code>default</code></td><td>300 lần/phút</td><td>Mọi lệnh</td></tr>' +
          '<tr><td><code>write</code></td><td>60 lần/phút</td><td>Đặt đơn, topup, huỷ, gọi lại, gửi lại email, báo lỗi</td></tr>' +
          '<tr><td><code>supplier</code></td><td>30 lần/phút</td><td>Tra dung lượng, danh sách gói topup</td></tr>' +
          '</tbody></table>',
        right: [
          {
            title: 'Gọi thử',
            code: {
              curl:
                "curl 'https://api.esim.vn/api/v1/partner-api/ping' \\\n  -H 'Authorization: Bearer {{KEY}}'",
              node:
                "const res = await fetch('https://api.esim.vn/api/v1/partner-api/ping', {\n  headers: { Authorization: `Bearer ${process.env.ESIM_API_KEY}` }, // {{KEY}}\n});\nconsole.log(await res.json());",
              php:
                "<?php\n$ch = curl_init('https://api.esim.vn/api/v1/partner-api/ping');\ncurl_setopt_array($ch, [\n    CURLOPT_RETURNTRANSFER => true,\n    CURLOPT_HTTPHEADER => ['Authorization: Bearer ' . getenv('ESIM_API_KEY')], // {{KEY}}\n]);\necho curl_exec($ch);",
              python:
                'import os, requests\n\nr = requests.get(\n    "https://api.esim.vn/api/v1/partner-api/ping",\n    headers={"Authorization": f"Bearer {os.environ[\'ESIM_API_KEY\']}"},  # {{KEY}}\n    timeout=30,\n)\nprint(r.json())',
            },
          },
          {
            title: 'Kết quả',
            json: {
              ok: true,
              mode: 'test',
              partnerId: 3,
              partnerName: 'Công ty ABC',
              serverTime: '2026-11-29T03:30:55.298Z',
              rateLimits: { default: 300, write: 60, supplier: 30 },
            },
          },
        ],
      },
      {
        id: 'xac-thuc',
        kind: 'page',
        title: 'Xác thực',
        html:
          '<p>Mọi lệnh đều cần API key. Cách khuyên dùng là header <code>Authorization</code>:</p>' +
          '<pre class="inline">Authorization: Bearer esk_live_…</pre>' +
          '<p>Nếu thư viện HTTP của bạn khó gửi header Authorization, dùng:</p>' +
          '<pre class="inline">X-API-Key: esk_live_…</pre>' +
          '<h3>Quản lý key</h3>' +
          '<ul>' +
          '<li>Mỗi tài khoản có tối đa 5 key thật và 5 key thử nghiệm đang hoạt động.</li>' +
          '<li>Có thể giới hạn mỗi key chỉ gọi được từ một số IP (ví dụ <code>203.0.113.10</code> hoặc dải <code>203.0.113.0/24</code>). Nên làm với mọi key thật.</li>' +
          '<li>Thu hồi key trong Cổng đối tác có hiệu lực ngay ở lần gọi kế tiếp.</li>' +
          '<li>Tạo key mới cần nhập mật khẩu bán hàng, giống lúc mua hàng trong Cổng. Gọi API bằng key thì không cần mật khẩu bán hàng.</li>' +
          '<li>esim.vn chỉ lưu mã băm của key, nên không ai (kể cả esim.vn) xem lại được key của bạn. Mất key thì thu hồi và tạo key khác.</li>' +
          '</ul>' +
          '<h3>Lỗi xác thực</h3>' +
          '<table><thead><tr><th>HTTP</th><th>code</th><th>Khi nào</th></tr></thead><tbody>' +
          '<tr><td>401</td><td><code>missing_api_key</code></td><td>Không gửi key</td></tr>' +
          '<tr><td>401</td><td><code>invalid_api_key</code></td><td>Key sai hoặc không tồn tại</td></tr>' +
          '<tr><td>401</td><td><code>key_revoked</code></td><td>Key đã bị thu hồi</td></tr>' +
          '<tr><td>403</td><td><code>api_not_enabled</code></td><td>Tài khoản chưa được bật API</td></tr>' +
          '<tr><td>403</td><td><code>account_inactive</code></td><td>Tài khoản đối tác đang tạm khoá</td></tr>' +
          '<tr><td>403</td><td><code>ip_not_allowed</code></td><td>Gọi từ IP không nằm trong danh sách của key</td></tr>' +
          '</tbody></table>',
        right: [
          {
            title: 'Header',
            raw: 'GET /api/v1/partner-api/balance HTTP/1.1\nHost: api.esim.vn\nAuthorization: Bearer {{KEY}}',
          },
          {
            title: '401 — key sai',
            json: apiError('invalid_api_key', 'API key không tồn tại.'),
          },
        ],
      },
      {
        id: 'quy-uoc',
        kind: 'page',
        title: 'Quy ước chung',
        html:
          '<h3>Định dạng</h3>' +
          '<ul>' +
          '<li>Request và response đều là JSON, UTF-8. Request có body phải gửi <code>Content-Type: application/json</code>.</li>' +
          '<li>Tên trường viết kiểu <code>camelCase</code>.</li>' +
          '<li>Tham số ngày <code>from</code>, <code>to</code> nhận <code>YYYY-MM-DD</code> (hiểu theo giờ Việt Nam, <code>to</code> tính hết ngày đó) hoặc ISO đầy đủ.</li>' +
          '<li>Code của bạn nên bỏ qua trường lạ thay vì báo lỗi: esim.vn có thể thêm trường mới bất cứ lúc nào.</li>' +
          '</ul>' +
          '<h3 id="phan-trang">Phân trang</h3>' +
          '<p>Danh sách đơn, eSIM, giao dịch ví, sự kiện dùng con trỏ. Gọi <code>GET /orders?limit=50</code>, nhận <code>hasMore</code> và <code>nextCursor</code>. Trang sau là <code>GET /orders?limit=50&amp;cursor=YzoxMjM0</code>. Hết dữ liệu khi <code>hasMore</code> là <code>false</code>. <code>limit</code> tối đa 200, mặc định 50.</p>' +
          '<p>Đừng tự tạo hay giải mã <code>cursor</code>, chỉ dùng lại đúng giá trị nhận được.</p>' +
          '<p>Riêng <code>GET /plans</code> dùng <code>page</code> và <code>limit</code> (tối đa 500), vì bảng giá sắp theo giá chứ không theo thời gian.</p>' +
          '<h3 id="dang-loi">Lỗi</h3>' +
          '<p>Mọi lỗi có cùng một dạng (xem bên phải).</p>' +
          '<ul>' +
          '<li>Code của bạn rẽ nhánh theo <code>error.code</code>. Mã này cố định.</li>' +
          '<li><code>error.message</code> viết cho người đọc, câu chữ có thể đổi. Đừng so sánh chuỗi này.</li>' +
          '<li><code>details</code> có hay không tuỳ lỗi.</li>' +
          '<li><code>requestId</code> cũng nằm ở header <code>X-Request-Id</code>. Khi cần esim.vn kiểm tra, gửi kèm mã này.</li>' +
          '</ul>' +
          '<p>Danh sách mã ở <a href="#ma-loi">Bảng mã lỗi</a>.</p>' +
          '<h3 id="idempotency">Idempotency-Key — chống mua trùng</h3>' +
          '<p>Mạng chập chờn là chuyện thường: bạn gửi lệnh đặt đơn, chờ quá lâu, kết nối đứt. Đơn đã tạo hay chưa? Gửi lại thì có mua hai lần không?</p>' +
          '<p>Để khỏi phải đoán, gửi kèm header <code>Idempotency-Key</code> với <code>POST /orders</code> và <code>POST /esims/{iccid}/topups</code>.</p>' +
          '<ul>' +
          '<li>Dùng một chuỗi ngẫu nhiên (UUID là tiện nhất) cho <b>mỗi đơn mới</b>, lưu lại cùng đơn bên bạn. Tối đa 255 ký tự.</li>' +
          '<li>Gửi lại đúng key với đúng body: esim.vn trả lại kết quả của lần đầu, không tạo đơn mới. Response có thêm header <code>Idempotent-Replayed: true</code>.</li>' +
          '<li>Cùng key mà body khác: lỗi <code>idempotency_key_reused</code> (422).</li>' +
          '<li>Gửi lại khi lần đầu chưa xong: lỗi <code>request_in_progress</code> (409). Đợi vài giây rồi gửi lại.</li>' +
          '<li>Lần đầu bị từ chối vì lỗi của request (4xx, ví dụ thiếu tiền) thì key được quên đi. Nạp tiền rồi gửi lại cùng key là được.</li>' +
          '<li>Lần đầu gặp lỗi hệ thống (5xx) giữa chừng thì key trả <code>outcome_unknown</code> (409). Lúc đó tra <code>GET /orders?externalRef=…</code> xem đơn đã có chưa rồi mới đặt lại bằng key mới.</li>' +
          '<li>Key được giữ 7 ngày.</li>' +
          '</ul>' +
          '<p>Ngoài ra, <code>externalRef</code> (mã đơn bên bạn) cũng là một lớp chặn: hai đơn không thể dùng chung một <code>externalRef</code>.</p>' +
          '<h3 id="gioi-han">Giới hạn tần suất</h3>' +
          '<p>Mỗi response có <code>X-RateLimit-Limit</code>, <code>X-RateLimit-Remaining</code>, <code>X-RateLimit-Reset</code> (số giây đến khi cửa sổ mới bắt đầu). Vượt giới hạn nhận <code>429 rate_limited</code> kèm <code>Retry-After</code>.</p>' +
          '<p>Đừng gọi <code>GET /plans</code> mỗi lần khách mở trang. Lưu bảng giá ở phía bạn và làm mới vài giờ một lần là đủ.</p>',
        right: [
          {
            title: 'Phân trang',
            json: { data: ['…'], hasMore: true, nextCursor: 'YzoxMjM0' },
          },
          {
            title: 'Dạng lỗi',
            json: apiError(
              'insufficient_balance',
              'Số dư ví không đủ để thanh toán đơn này. Hãy nạp thêm tiền vào ví ký quỹ.',
              { requiredVnd: 160000, balanceVnd: 25000 },
            ),
          },
          {
            title: 'Header gửi kèm khi đặt đơn',
            raw: 'Idempotency-Key: 4f1c2a7e-0b9d-4e55-9c1a-2d7f3b8e6a10',
          },
          {
            title: 'Header trả về',
            raw:
              'X-Request-Id: req_354a608df79e4e068ddc045d\nX-Esim-Mode: live\nX-RateLimit-Limit: 300\nX-RateLimit-Remaining: 297\nX-RateLimit-Reset: 41',
          },
        ],
      },
      {
        id: 'luong-ban',
        kind: 'page',
        title: 'Luồng bán một eSIM',
        html:
          '<p>Đây là luồng phần lớn đối tác dùng. Đọc phần này trước rồi hãy xem chi tiết từng lệnh.</p>' +
          '<ol class="flow">' +
          '<li><b>Đồng bộ bảng giá</b> vài giờ một lần bằng <a href="#danh-sach-goi">GET /plans</a>.</li>' +
          '<li>Khách thanh toán cho bạn qua cổng thanh toán của bạn.</li>' +
          '<li><b>Đặt đơn</b> bằng <a href="#tao-don">POST /orders</a> kèm <code>Idempotency-Key</code>. Ví bị trừ ngay. Nhận về <code>201</code> với <code>status</code> là <code>processing</code> hoặc <code>completed</code>.</li>' +
          '<li><b>Chờ eSIM</b>: nghe webhook <code>esim.ready</code> / <code>order.completed</code>, hoặc hỏi lại <a href="#chi-tiet-don">GET /orders/{orderNumber}</a> vài giây một lần.</li>' +
          '<li><b>Giao QR</b>: lấy ảnh từ <a href="#qr-esim">GET /esims/{iccid}/qrcode</a> hoặc dùng <code>install.lpa</code> tự vẽ QR. Hoặc để esim.vn gửi email QR bằng <code>recipientEmail</code>.</li>' +
          '<li>Khách kích hoạt: nhận webhook <code>esim.activated</code>.</li>' +
          '<li>Khách mua thêm data: <a href="#goi-topup">GET /esims/{iccid}/topup-packages</a> rồi <a href="#tao-topup">POST /esims/{iccid}/topups</a>, nhận <code>topup.completed</code>.</li>' +
          '</ol>' +
          '<h3>Vài điều nên biết</h3>' +
          '<ul>' +
          '<li><b>Phần lớn đơn xong trong vài giây</b>, nhưng có nhà mạng cấp eSIM chậm hơn (có khi vài phút). Response của <code>POST /orders</code> có thể vẫn là <code>processing</code> với <code>esims: []</code>. Đó không phải lỗi.</li>' +
          '<li><b>Ví bị trừ ngay khi tạo đơn.</b> Nếu nhà mạng chưa cấp được, đơn vẫn giữ tiền và hệ thống tự gọi lại. Chỉ esim.vn hoàn tiền, khi bạn báo lỗi hoặc yêu cầu.</li>' +
          '<li><b>Ai gửi QR cho khách?</b> Truyền <code>recipientEmail</code> thì esim.vn gửi email QR mang thương hiệu bạn đã cấu hình trong "Cấu hình thương hiệu". Bỏ trống thì không ai nhận email, bạn tự lấy QR qua API.</li>' +
          '<li><b>QR là thông tin nhạy cảm</b>: ai quét được QR là cài được eSIM. Chỉ hiện cho đúng khách đã mua.</li>' +
          '</ul>',
        right: [
          {
            title: 'Sơ đồ',
            raw:
              'Website của bạn                    esim.vn\n' +
              '───────────────                    ───────────────────────\n' +
              '(1) Đồng bộ bảng giá  ── GET /plans ──────────▶\n' +
              '                      ◀── giá đại lý, giá lẻ gợi ý\n\n' +
              '(2) Khách thanh toán cho bạn\n\n' +
              '(3) Đặt đơn           ── POST /orders ────────▶  trừ ví\n' +
              '                      ◀── 201 processing | completed\n\n' +
              '(4) Chờ eSIM          ◀── webhook esim.ready\n' +
              '                      ◀── webhook order.completed\n\n' +
              '(5) Giao QR           ── GET /esims/{iccid}/qrcode ─▶\n\n' +
              '(6) Khách kích hoạt   ◀── webhook esim.activated\n\n' +
              '(7) Mua thêm data     ── GET  …/topup-packages ─▶\n' +
              '                      ── POST …/topups ─────────▶  trừ ví\n' +
              '                      ◀── webhook topup.completed',
          },
        ],
      },
    ],
  });

  // ========================================================= Tài khoản và ví

  D.groups.push({
    id: 'tai-khoan',
    title: 'Tài khoản và ví',
    items: [
      {
        id: 'ping',
        kind: 'endpoint',
        method: 'GET',
        path: '/ping',
        title: 'Kiểm tra key',
        desc:
          '<p>Trả về môi trường của key (<code>mode</code>), mã đối tác, giờ máy chủ và giới hạn tần suất. Dùng làm health check hoặc để kiểm tra key mới tạo.</p>',
        responses: [
          {
            name: 'Thành công',
            status: 200,
            body: {
              ok: true,
              mode: 'live',
              partnerId: 3,
              partnerName: 'Công ty ABC',
              serverTime: '2026-11-29T03:30:55.298Z',
              rateLimits: { default: 300, write: 60, supplier: 30 },
            },
          },
          { name: 'Thiếu key', status: 401, body: apiError('missing_api_key', 'Thiếu API key. Gửi key trong header "Authorization: Bearer <key>".') },
          { name: 'IP không được phép', status: 403, body: apiError('ip_not_allowed', 'Địa chỉ IP 198.51.100.7 không nằm trong danh sách IP được phép của key này.') },
        ],
        errors: AUTH_ERRORS,
      },
      {
        id: 'tai-khoan-info',
        kind: 'endpoint',
        method: 'GET',
        path: '/account',
        title: 'Thông tin tài khoản',
        desc: '<p>Tên, hạng đối tác, trạng thái tài khoản, key đang dùng và ví.</p>',
        responses: [
          {
            name: 'Thành công',
            status: 200,
            body: {
              partnerId: 3,
              name: 'Công ty ABC',
              email: 'ketoan@abc.vn',
              status: 'active',
              tier: 'gold',
              mode: 'live',
              apiKeyId: 7,
              wallet: { currency: 'VND', balanceVnd: 4850000, availableVnd: 4850000, locked: false, creditLimit: null, mode: 'live' },
            },
          },
        ],
      },
      {
        id: 'so-du',
        kind: 'endpoint',
        method: 'GET',
        path: '/balance',
        title: 'Số dư ví',
        desc:
          '<p>Số dư ví ký quỹ. Với key sandbox là ví ảo sandbox.</p>' +
          '<p>Nạp tiền vào ví làm trong Cổng đối tác (chuyển khoản), API không có lệnh nạp. Nên kiểm tra số dư định kỳ và tự cảnh báo khi xuống thấp, để khách không gặp lỗi lúc đặt.</p>',
        fields: [
          ['balanceVnd', 'integer', 'Số dư ví ký quỹ'],
          ['availableVnd', 'integer', 'Phần dùng được ngay (đã trừ tiền đang chờ rút, nếu có)'],
          ['locked', 'boolean', '<code>true</code> khi ví đang bị khoá, mọi lệnh mua sẽ bị từ chối'],
          ['creditLimit', 'object | null', 'Chỉ có với tài khoản dùng hạn mức thay cho ký quỹ: <code>{ limitVnd, usedVnd, remainingVnd }</code>'],
          ['mode', 'string', '<code>live</code> hoặc <code>test</code>'],
        ],
        responses: [
          {
            name: 'Thành công',
            status: 200,
            body: { currency: 'VND', balanceVnd: 4850000, availableVnd: 4850000, locked: false, creditLimit: null, mode: 'live' },
          },
        ],
      },
      {
        id: 'giao-dich-vi',
        kind: 'endpoint',
        method: 'GET',
        path: '/wallet/transactions',
        title: 'Lịch sử giao dịch ví',
        desc:
          '<p>Sổ ví: mỗi lần trừ tiền, hoàn tiền, nạp tiền. Mới nhất trước. <code>amountVnd</code> âm là tiền ra, dương là tiền vào.</p>',
        query: [
          ['limit', 'integer', 'Số dòng mỗi trang, tối đa 200, mặc định 50', '50'],
          ['cursor', 'string', 'Lấy từ <code>nextCursor</code> của trang trước', ''],
          ['from', 'date', 'Từ ngày (giờ Việt Nam)', '2026-11-01'],
          ['to', 'date', 'Đến hết ngày', '2026-11-30'],
          ['type', 'string', 'Lọc theo loại giao dịch, xem bảng dưới', 'order_purchase'],
        ],
        sampleQuery: '?from=2026-11-01&to=2026-11-30&limit=50',
        after:
          '<h4>Các loại giao dịch</h4>' +
          '<table><thead><tr><th>type</th><th>Nghĩa</th></tr></thead><tbody>' +
          '<tr><td><code>deposit</code></td><td>Nạp tiền</td></tr>' +
          '<tr><td><code>deposit_bonus</code></td><td>Tiền thưởng khuyến mãi nạp</td></tr>' +
          '<tr><td><code>order_purchase</code></td><td>Trừ tiền mua eSIM / topup</td></tr>' +
          '<tr><td><code>order_purchase_reversal</code></td><td>Hoàn tiền cho đơn</td></tr>' +
          '<tr><td><code>manual_credit</code>, <code>manual_debit</code></td><td>esim.vn điều chỉnh tay</td></tr>' +
          '<tr><td><code>credit_limit_reset</code></td><td>Đặt lại hạn mức đầu tháng</td></tr>' +
          '</tbody></table>',
        responses: [
          {
            name: 'Thành công',
            status: 200,
            body: {
              data: [
                {
                  id: 4,
                  type: 'order_purchase',
                  amountVnd: -16000,
                  balanceAfterVnd: 984000,
                  description: 'Mua 2 eSIM (1 gói) — đơn ' + ORDER_NO,
                  orderNumber: ORDER_NO,
                  createdAt: '2026-11-29T03:37:48.611Z',
                },
              ],
              hasMore: false,
              nextCursor: null,
            },
          },
          { name: 'Ngày sai', status: 400, body: apiError('invalid_date', '"from" phải có dạng YYYY-MM-DD hoặc ISO 8601.') },
        ],
      },
    ],
  });

  // ========================================================= Bảng giá

  D.groups.push({
    id: 'bang-gia',
    title: 'Bảng giá',
    items: [
      {
        id: 'diem-den',
        kind: 'endpoint',
        method: 'GET',
        path: '/destinations',
        title: 'Quốc gia và khu vực',
        desc:
          '<p>Danh sách quốc gia và khu vực đang có gói. Dùng <code>id</code> để lọc <a href="#danh-sach-goi">GET /plans</a>. <code>keywords</code> gồm tên tiếng Việt, tiếng Anh và bản không dấu, tiện cho ô tìm kiếm phía bạn.</p>',
        responses: [
          {
            name: 'Thành công',
            status: 200,
            body: {
              data: [
                { id: 'r:59', type: 'region', name: 'Châu Á (Asia 14 areas)', keywords: ['Châu Á', 'Asia 14 areas', 'Chau A'] },
                { id: 'd:12', type: 'country', name: 'Nhật Bản (Japan)', keywords: ['Nhật Bản', 'Japan', 'Nhat Ban'] },
              ],
            },
          },
        ],
      },
      {
        id: 'danh-sach-goi',
        kind: 'endpoint',
        method: 'GET',
        path: '/plans',
        title: 'Bảng giá đại lý',
        desc:
          '<p>Bảng giá đại lý của bạn, sắp theo giá tăng dần. Giá tính theo hạng đối tác hiện tại.</p>' +
          '<div class="note">Giá đại lý thay đổi khi esim.vn đổi giá vốn hoặc khi hạng đối tác của bạn đổi. Lưu bảng giá và làm mới vài giờ một lần, đừng ghi cứng giá trong code.</div>',
        query: [
          ['destination', 'string', 'Lấy từ <a href="#diem-den">GET /destinations</a>', 'd:12'],
          ['search', 'string', 'Tìm theo tên gói, tên nước, mã gói', 'japan'],
          ['days', 'integer', 'Đúng số ngày', '7'],
          ['data', 'string', 'Dung lượng', '5GB'],
          ['planType', 'string', '<code>fixed</code>, <code>daily</code> hoặc <code>unlimited</code>', 'fixed'],
          ['supportsTopup', 'boolean', 'Chỉ gói nạp thêm được', 'true'],
          ['hasCallSms', 'boolean', 'Có nghe gọi / SMS', 'true'],
          ['tiktokAndAi', 'boolean', 'Dùng được TikTok, ChatGPT', 'true'],
          ['page', 'integer', 'Trang, bắt đầu từ 1', '1'],
          ['limit', 'integer', 'Tối đa 500, mặc định 100', '100'],
        ],
        sampleQuery: '?destination=d:12&days=7&limit=100',
        fieldsTitle: 'Các trường cần để ý',
        fields: [
          ['id', 'integer', 'Dùng khi đặt đơn (<code>planId</code>)'],
          ['code', 'string', 'Mã gói ổn định, dễ đọc. <code>GET /plans/{code}</code> cũng được'],
          ['coverage', 'string', '<code>country</code> (một nước, xem <code>destination</code>) hoặc <code>region</code> (nhiều nước, xem <code>region.countries</code>)'],
          ['destination.countryCode', 'string | null', 'Mã nước ISO 2 chữ (<code>JP</code>, <code>TH</code>) để khớp với danh sách nước bên bạn. Mỗi nước trong <code>region.countries</code> cũng có'],
          ['flagUrl', 'string | null', 'Ảnh cờ SVG trên esim.vn, dùng thẳng trong thẻ <code>&lt;img&gt;</code> được'],
          ['price.agentVnd', 'integer', '<b>Số tiền bị trừ ví</b> cho một eSIM'],
          ['price.suggestedRetailVnd', 'integer', 'Giá bán lẻ gợi ý. Bạn tự quyết giá bán của mình'],
          ['price.listVnd', 'integer', 'Giá niêm yết trên esim.vn'],
          ['purchasable', 'boolean', '<code>false</code> khi gói tạm chưa có giá, đặt sẽ bị từ chối'],
          ['isDayPass', 'boolean', 'Gói theo ngày: khách chọn 1–365 ngày, truyền <code>days</code> khi đặt. Giá trong <code>price</code> là giá 1 ngày. Giá từng số ngày nằm trong <code>dayPassPrices</code> của <a href="#chi-tiet-goi">GET /plans/{id}</a>'],
          ['activationDeadline', 'string | null', 'Ngày cuối khách phải kích hoạt eSIM (<code>yyyy-mm-dd</code>, giờ Việt Nam), tính từ hôm nay. Quá ngày này eSIM mất hiệu lực. <code>null</code> khi nhà mạng không công bố'],
          ['topupKind', 'string', 'Mua thêm cho eSIM này thì được gì: <code>topup</code> (gia hạn gói), <code>addon</code> (thêm data trong cùng thời hạn), <code>none</code> (không mua thêm được)'],
          ['hotspotAllowance', 'string | null', 'Mức chia sẻ hotspot nhà mạng cho phép, ví dụ <code>10GB/ngày</code>'],
          ['validityStart', 'string', 'Gói bắt đầu tính từ lúc nào: <code>installation</code> (cài eSIM) hay <code>first_connection</code> (kết nối mạng lần đầu)'],
          ['dailyReset', 'object', 'Với gói theo ngày: data đặt lại theo 24 giờ cuốn chiếu (<code>rolling_24h</code>) hay theo giờ cố định'],
          ['tiktokAndAi', 'boolean | null', '<code>true</code> khi TikTok chạy trên cả iPhone lẫn Android <b>và</b> ChatGPT chạy. <code>null</code> khi chưa xác định được'],
          ['appSupport', 'object', 'Chi tiết của câu trên: <code>tiktokIos</code>, <code>tiktokAndroid</code>, <code>chatGpt</code> (cả ba <code>null</code> khi chưa xác định). Có gói TikTok chạy trên iPhone mà không chạy trên Android, nên đừng hứa với khách chỉ dựa vào <code>tiktokAndAi</code>'],
          ['stockAvailable', 'integer | null', 'Số eSIM còn trong kho với gói bán từ kho có sẵn. <code>null</code> với gói nhà mạng cấp theo yêu cầu'],
          ['isCheapest', 'boolean', 'Gói rẻ nhất cùng điểm đến, dung lượng và số ngày. Hợp để gắn nhãn "Rẻ nhất"'],
          ['kycRequired', 'boolean', 'Gói cần khách xác minh danh tính'],
          ['refundable', 'boolean', 'Gói có hỗ trợ hoàn tiền khi eSIM lỗi'],
        ],
        responses: [
          {
            name: 'Thành công',
            status: 200,
            body: { data: [PLAN], pagination: { page: 1, limit: 100, total: 329, hasMore: true } },
          },
        ],
      },
      {
        id: 'chi-tiet-goi',
        kind: 'endpoint',
        method: 'GET',
        path: '/plans/{idOrCode}',
        title: 'Một gói',
        desc:
          '<p>Một gói, theo <code>id</code> (<code>/plans/10242</code>) hoặc <code>code</code> (<code>/plans/jp-100mb-7days-fixed-es</code>). Gói đã ngừng bán trả <code>404 plan_not_found</code>.</p>' +
          '<p>Trả các trường như trong <a href="#danh-sach-goi">danh sách</a>, thêm <code>dayPassPrices</code>. Với gói thường, trường này là <code>null</code>. Với gói theo ngày, đây là bảng giá từ 1 đến 365 ngày, đúng số tiền bị trừ khi đặt với <code>days</code> đó.</p>' +
          '<div class="note">Giá đại lý theo ngày không tăng đều (làm tròn tới nghìn, có mức trần theo giá web), nên đọc đúng dòng trong bảng, đừng lấy giá 1 ngày nhân số ngày.</div>',
        pathParams: [['idOrCode', 'string', '<code>id</code> hoặc <code>code</code> của gói', '10242']],
        fields: [
          ['dayPassPrices[].days', 'integer', 'Số ngày, 1–365'],
          ['dayPassPrices[].agentVnd', 'integer', 'Số tiền bị trừ ví cho một eSIM với số ngày đó'],
          ['dayPassPrices[].listVnd', 'integer', 'Giá trên esim.vn'],
          ['dayPassPrices[].suggestedRetailVnd', 'integer', 'Giá bán lẻ gợi ý'],
        ],
        responses: [
          { name: 'Gói thường', status: 200, body: Object.assign({}, PLAN, { dayPassPrices: null }) },
          {
            name: 'Gói theo ngày',
            status: 200,
            body: Object.assign({}, PLAN, {
              id: 10092,
              code: 'tr-500mb-1days-daily-es',
              name: 'Turkey - Daily 500 MB/day - 1 day',
              destination: { name: 'Thổ Nhĩ Kỳ', countryCode: 'TR', flagUrl: 'https://esim.vn/flags/TR.svg' },
              planType: 'daily',
              dataMb: 500,
              durationDays: 1,
              isDayPass: true,
              dayPassPrices: [
                { days: 1, agentVnd: 8000, listVnd: 58000, suggestedRetailVnd: 13000 },
                { days: 2, agentVnd: 16000, listVnd: 66000, suggestedRetailVnd: 27000 },
                { days: 3, agentVnd: 23000, listVnd: 73000, suggestedRetailVnd: 38000 },
                '… tới 365 ngày',
              ],
            }),
          },
          { name: 'Không có gói', status: 404, body: apiError('plan_not_found', 'Không tìm thấy gói này hoặc gói đã ngừng bán.') },
        ],
      },
      {
        id: 'bao-gia',
        kind: 'endpoint',
        method: 'POST',
        path: '/quotes',
        title: 'Báo giá',
        desc:
          '<p>Tính tiền trước khi đặt. Không trừ tiền, không tạo đơn. <code>canOrder: false</code> thì <code>error</code> cho biết lý do (thiếu tiền, gói ngừng bán…). Cùng một gói xuất hiện hai lần sẽ được gộp thành một dòng.</p>' +
          '<p>Luôn báo giá trước với gói theo ngày (<code>isDayPass</code>): giá không phải lúc nào cũng là giá 1 ngày nhân số ngày.</p>',
        body: [
          ['items[]', 'array', true, '1–50 dòng'],
          ['items[].planId', 'integer', true, '<code>id</code> của gói'],
          ['items[].quantity', 'integer', true, '1–500'],
          ['items[].days', 'integer', false, 'Chỉ gói theo ngày, 1–365'],
        ],
        bodyExample: { items: [{ planId: 10242, quantity: 2 }, { planId: 15873, quantity: 1, days: 10 }] },
        responses: [
          {
            name: 'Thành công',
            status: 200,
            body: {
              currency: 'VND',
              items: [
                { planId: 10242, planName: 'Japan (Nhật Bản) - Total 100 MB - 7 days', days: null, quantity: 2, unitPriceVnd: 8000, totalVnd: 16000, error: null },
                { planId: 15873, planName: 'Korea - Daily 1 GB/day - 10 days', days: 10, quantity: 1, unitPriceVnd: 95000, totalVnd: 95000, error: null },
              ],
              esimCount: 3,
              totalVnd: 111000,
              balanceVnd: 4850000,
              canOrder: true,
              error: null,
            },
          },
          { name: 'Dữ liệu sai', status: 422, body: apiError('validation_failed', 'quantity tối đa 500 eSIM mỗi dòng.') },
        ],
      },
    ],
  });

  // ========================================================= Đơn hàng

  D.groups.push({
    id: 'don-hang',
    title: 'Đơn hàng',
    items: [
      {
        id: 'tao-don',
        kind: 'endpoint',
        method: 'POST',
        path: '/orders',
        title: 'Đặt eSIM',
        rate: 'write',
        idem: true,
        desc:
          '<p>Đặt mua eSIM. <b>Trừ ví ngay.</b></p>' +
          '<ol>' +
          '<li>Tạo một <code>Idempotency-Key</code> mới cho đơn và lưu lại cùng đơn bên bạn.</li>' +
          '<li>Truyền <code>planId</code> và <code>quantity</code> cho từng gói. Một đơn có thể gồm nhiều gói.</li>' +
          '<li>Truyền <code>externalRef</code> là mã đơn bên bạn để tra lại về sau.</li>' +
          '<li>Có <code>recipientEmail</code> thì mọi eSIM trong đơn gửi về email đó. Bán cho nhiều khách khác nhau thì đặt mỗi khách một đơn.</li>' +
          '</ol>' +
          '<p>Response có thể là <code>completed</code> (đã có eSIM) hoặc <code>processing</code> với <code>esims: []</code> (nhà mạng chưa trả). Với <code>processing</code>, đợi webhook <code>order.completed</code> hoặc hỏi lại <a href="#chi-tiet-don">GET /orders/{orderNumber}</a>.</p>',
        body: [
          ['items[]', 'array', true, '1–50 dòng'],
          ['items[].planId', 'integer', true, '<code>id</code> của gói'],
          ['items[].quantity', 'integer', true, '1–500 eSIM mỗi dòng'],
          ['items[].days', 'integer', false, 'Bắt buộc với gói theo ngày, 1–365'],
          ['recipientEmail', 'string', false, 'Email khách nhận QR. Bỏ trống thì không gửi email'],
          ['externalRef', 'string', false, 'Mã đơn bên bạn, tối đa 100 ký tự, gồm chữ, số và <code>. _ : - / #</code>. Không được trùng'],
        ],
        bodyExample: { items: [{ planId: 10242, quantity: 2 }], recipientEmail: 'khach@example.com', externalRef: 'WEB-100045' },
        responses: [
          { name: 'Đã cấp eSIM', status: 201, body: order({}) },
          {
            name: 'Đang chờ nhà mạng',
            status: 201,
            body: order({ status: 'processing', esimCount: 0, updatedAt: '2026-11-29T03:37:48.578Z', items: [Object.assign({}, ORDER_ITEM, { esimCount: 0 })], esims: [] }),
          },
          {
            name: 'Thiếu tiền',
            status: 402,
            body: apiError('insufficient_balance', 'Số dư ví không đủ để thanh toán đơn này. Hãy nạp thêm tiền vào ví ký quỹ.', { requiredVnd: 16000, balanceVnd: 5000 }),
          },
          {
            name: 'Trùng externalRef',
            status: 409,
            body: apiError('duplicate_external_ref', 'externalRef "WEB-100045" đã dùng cho đơn ' + ORDER_NO + '.', { orderNumber: ORDER_NO }),
          },
          {
            name: 'Đang xử lý cùng key',
            status: 409,
            body: apiError('request_in_progress', 'Yêu cầu với Idempotency-Key này đang được xử lý. Đợi vài giây rồi gọi lại.'),
          },
        ],
        errors: ['insufficient_balance', 'order_rejected', 'duplicate_external_ref', 'validation_failed', 'request_in_progress', 'outcome_unknown', 'idempotency_key_reused'],
      },
      {
        id: 'trang-thai-don',
        kind: 'page',
        title: 'Trạng thái đơn',
        html:
          '<table><thead><tr><th>status</th><th>Nghĩa</th><th>Bạn nên làm gì</th></tr></thead><tbody>' +
          '<tr><td><code>processing</code></td><td>Đã trừ ví, đang chờ nhà mạng cấp eSIM / nạp topup</td><td>Đợi webhook hoặc hỏi lại</td></tr>' +
          '<tr><td><code>completed</code></td><td>Đã cấp đủ eSIM (<code>esimCount</code> = <code>quantity</code>), hoặc topup đã nạp</td><td>Giao cho khách</td></tr>' +
          '<tr><td><code>failed</code></td><td>Không cấp được, esim.vn đang xử lý</td><td>Thử <a href="#goi-lai-don">retry</a>; vẫn lỗi thì liên hệ esim.vn</td></tr>' +
          '<tr><td><code>cancelled</code></td><td>Đơn đã huỷ</td><td>Tiền đã về ví</td></tr>' +
          '<tr><td><code>refunded</code></td><td>Đơn đã được hoàn tiền toàn bộ</td><td>Thu hồi eSIM bên bạn nếu có</td></tr>' +
          '</tbody></table>' +
          '<p>Một phần đơn có thể được hoàn (ví dụ 1 trong 3 eSIM lỗi): <code>status</code> không đổi, <code>refundedVnd</code> tăng và bạn nhận sự kiện <code>order.refunded</code>.</p>' +
          '<p><code>source</code> là <code>api</code> nếu đơn tạo qua API, <code>portal</code> nếu tạo trong Cổng đối tác. <code>type</code> là <code>esim</code> hoặc <code>topup</code>.</p>',
        right: [
          {
            title: 'Vòng đời',
            raw: 'processing ──▶ completed ──▶ (refunded)\n     │\n     └──▶ failed ──retry──▶ completed\n              └──▶ refunded\n\nprocessing ──cancel──▶ cancelled',
          },
        ],
      },
      {
        id: 'danh-sach-don',
        kind: 'endpoint',
        method: 'GET',
        path: '/orders',
        title: 'Danh sách đơn',
        desc: '<p>Danh sách đơn, mới nhất trước. Danh sách không kèm <code>items</code> và <code>esims</code>; gọi chi tiết đơn để lấy.</p>',
        query: [
          ['status', 'string', '<code>processing</code>, <code>completed</code>, <code>failed</code>, <code>cancelled</code>, <code>refunded</code>', 'completed'],
          ['type', 'string', '<code>esim</code> hoặc <code>topup</code>', 'esim'],
          ['externalRef', 'string', 'Mã đơn bên bạn', 'WEB-100045'],
          ['iccid', 'string', 'Đơn chứa eSIM này, hoặc topup cho eSIM này', ICCID],
          ['source', 'string', '<code>api</code> hoặc <code>portal</code>', 'api'],
          ['from', 'date', 'Từ ngày', '2026-11-01'],
          ['to', 'date', 'Đến hết ngày', '2026-11-30'],
          ['limit', 'integer', 'Tối đa 200, mặc định 50', '50'],
          ['cursor', 'string', 'Từ <code>nextCursor</code>', ''],
        ],
        sampleQuery: '?externalRef=WEB-100045',
        responses: [{ name: 'Thành công', status: 200, body: { data: [ORDER_SUMMARY], hasMore: false, nextCursor: null } }],
      },
      {
        id: 'chi-tiet-don',
        kind: 'endpoint',
        method: 'GET',
        path: '/orders/{orderNumber}',
        title: 'Chi tiết đơn',
        desc: '<p>Chi tiết đơn, có <code>items</code> và <code>esims</code>. Đây là nguồn trạng thái chính xác nhất: khi thứ tự webhook không rõ ràng, hỏi lệnh này.</p>',
        pathParams: [['orderNumber', 'string', 'Mã đơn esim.vn', ORDER_NO]],
        fieldsTitle: 'Các trường chỉ có ở chi tiết đơn',
        fields: [
          ['suggestedRetailTotalVnd', 'integer', 'Tổng giá bán lẻ gợi ý của cả đơn'],
          ['refunds[]', 'array', 'Từng lần tiền được hoàn về ví: <code>amountVnd</code>, <code>reason</code> (lý do esim.vn ghi), <code>at</code>'],
          ['provisioning', 'object | null', 'Đơn lớn được cấp eSIM dần dần: <code>pacedRemaining</code> (còn bao nhiêu eSIM chưa cấp), <code>pacedEndsAt</code> (dự kiến xong lúc nào)'],
          ['items[].plan', 'object', 'Thông tin gói của dòng: điểm đến, nhà mạng, dung lượng, KYC… (cùng dạng <code>plan</code> của eSIM)'],
          ['items[].provisioning', 'object | null', 'Khi dòng còn thiếu eSIM: <code>missingEsims</code>, <code>supplierAccepted</code> (nhà mạng đã nhận, đang chờ), <code>canRetry</code> (gọi <a href="#goi-lai-don">retry</a> được), <code>attempts</code>, <code>lastAttemptAt</code>, <code>nextRetryAt</code> (lần hệ thống tự gọi lại), <code>settled</code> (dòng đã hoàn tiền, không cấp nữa). <code>null</code> khi dòng đã đủ eSIM'],
        ],
        responses: [
          { name: 'Thành công', status: 200, body: order({}) },
          {
            name: 'Đang thiếu eSIM',
            status: 200,
            body: order({
              status: 'failed',
              esimCount: 0,
              esims: [],
              items: [
                Object.assign({}, ORDER_ITEM, {
                  esimCount: 0,
                  provisioning: {
                    missingEsims: 2,
                    supplierAccepted: false,
                    canRetry: true,
                    attempts: 3,
                    lastAttemptAt: '2026-11-29T03:52:10.000Z',
                    nextRetryAt: '2026-11-29T04:22:10.000Z',
                    settled: false,
                  },
                }),
              ],
            }),
          },
          {
            name: 'Có hoàn tiền',
            status: 200,
            body: order({
              refundedVnd: 8000,
              refunds: [{ amountVnd: 8000, reason: 'Hoàn 1 eSIM lỗi không kết nối được', at: '2026-11-30T09:12:00.000Z' }],
            }),
          },
          { name: 'Không có đơn', status: 404, body: apiError('order_not_found', 'Không tìm thấy đơn ' + ORDER_NO + '.') },
        ],
      },
      {
        id: 'goi-lai-don',
        kind: 'endpoint',
        method: 'POST',
        path: '/orders/{orderNumber}/retry',
        title: 'Gọi lại nhà mạng',
        rate: 'write',
        desc:
          '<p>Gọi lại nhà mạng cho những eSIM chưa cấp được. Chỉ dùng được khi nhà mạng đã từ chối rõ ràng; trường hợp không chắc (ví dụ quá thời gian chờ) esim.vn cần kiểm tra tay để khỏi cấp trùng.</p>' +
          '<p>Body không bắt buộc. Truyền <code>itemIds</code> để chỉ gọi lại vài dòng.</p>',
        pathParams: [['orderNumber', 'string', 'Mã đơn', ORDER_NO]],
        body: [['itemIds', 'integer[]', false, '<code>itemId</code> trong <code>items</code> của đơn. Bỏ trống là mọi dòng lỗi']],
        bodyExample: { itemIds: [786] },
        responses: [
          { name: 'Đã gửi lại', status: 200, body: { orderNumber: ORDER_NO, retriedItems: 1, message: 'Đã gửi lại yêu cầu cấp eSIM.' } },
          { name: 'Không gọi lại được', status: 400, body: apiError('retry_not_available', 'Chưa thể gọi lại cho đơn này: chỉ đơn ở trạng thái "failed" mới gọi lại được.') },
        ],
      },
      {
        id: 'huy-don',
        kind: 'endpoint',
        method: 'POST',
        path: '/orders/{orderNumber}/cancel',
        title: 'Huỷ đơn',
        rate: 'write',
        desc:
          '<p>Huỷ đơn và hoàn tiền vào ví. Chỉ huỷ được khi <b>chưa có eSIM nào được cấp và nhà mạng chưa nhận đơn</b>.</p>' +
          '<div class="note">Đơn ví thường được nhà mạng nhận ngay, nên lệnh này hay trả <code>order_not_cancellable</code>. Khi đó dùng <a href="#bao-loi-esim">báo lỗi / yêu cầu hoàn tiền</a>.</div>',
        pathParams: [['orderNumber', 'string', 'Mã đơn', ORDER_NO]],
        responses: [
          { name: 'Đã huỷ', status: 200, body: order({ status: 'cancelled', esimCount: 0, esims: [], refundedVnd: 16000, refundedNowVnd: 16000 }) },
          { name: 'Không huỷ được', status: 400, body: apiError('order_not_cancellable', 'Đơn đã được nhà mạng nhận, không huỷ được. Hãy gửi báo lỗi hoặc yêu cầu hoàn tiền.') },
        ],
      },
      {
        id: 'gui-lai-email-don',
        kind: 'endpoint',
        method: 'POST',
        path: '/orders/{orderNumber}/resend-email',
        title: 'Gửi lại email QR của đơn',
        rate: 'write',
        desc: '<p>Gửi lại email QR của cả đơn tới <code>recipientEmail</code> của đơn (hoặc email tài khoản đối tác nếu đơn không có).</p>',
        pathParams: [['orderNumber', 'string', 'Mã đơn', ORDER_NO]],
        responses: [{ name: 'Đã gửi', status: 200, body: { orderNumber: ORDER_NO, sent: 2 } }],
      },
    ],
  });

  // ========================================================= eSIM

  D.groups.push({
    id: 'esim',
    title: 'eSIM',
    items: [
      {
        id: 'danh-sach-esim',
        kind: 'endpoint',
        method: 'GET',
        path: '/esims',
        title: 'Danh sách eSIM',
        desc:
          '<p>Danh sách eSIM, mới nhất trước.</p>',
        query: [
          ['status', 'string', '<code>sold</code>, <code>active</code>, <code>expired</code>, <code>deactivated</code>, <code>refunded</code>', 'active'],
          ['orderNumber', 'string', 'eSIM của một đơn', ORDER_NO],
          ['externalRef', 'string', 'eSIM của đơn có mã này bên bạn', 'WEB-100045'],
          ['from', 'date', 'Từ ngày', '2026-11-01'],
          ['to', 'date', 'Đến hết ngày', '2026-11-30'],
          ['limit', 'integer', 'Tối đa 200, mặc định 50', '50'],
          ['cursor', 'string', 'Từ <code>nextCursor</code>', ''],
        ],
        sampleQuery: '?status=active&limit=50',
        responses: [{ name: 'Thành công', status: 200, body: { data: [ESIM], hasMore: false, nextCursor: null } }],
      },
      {
        id: 'chi-tiet-esim',
        kind: 'endpoint',
        method: 'GET',
        path: '/esims/{iccid}',
        title: 'Chi tiết eSIM',
        desc:
          '<p>Một eSIM kèm thông tin cài đặt và gói đã bán. QR, LPA lấy lại được bất cứ lúc nào qua lệnh này.</p>' +
          '<p>Riêng lệnh này có thêm <code>topupOrders</code> (mã các đơn topup) và <code>topups[]</code>: chi tiết từng lần bạn nạp thêm cho eSIM (<code>orderNumber</code>, <code>status</code>, <code>packageName</code>, <code>dataText</code>, <code>durationDays</code>, <code>isUnlimited</code>, <code>totalVnd</code>, <code>refundedVnd</code>, <code>createdAt</code>). Không gồm các lần khách tự nạp trên esim.vn.</p>',
        pathParams: [['iccid', 'string', 'ICCID của eSIM', ICCID]],
        fields: [
          ['status', 'string', '<code>sold</code> (đã bán, chưa dùng), <code>active</code> (đang dùng), <code>expired</code> (hết hạn), <code>deactivated</code> (bị khoá), <code>refunded</code> (đã hoàn tiền)'],
          ['install.lpa', 'string', 'Chuỗi nằm trong mã QR. Tự vẽ QR từ chuỗi này cũng được'],
          ['install.smdpAddress', 'string', 'Cho khách nhập tay khi không quét được QR'],
          ['install.activationCode', 'string', 'Cho khách nhập tay khi không quét được QR'],
          ['install.qrCodeUrl', 'string', 'Link ảnh QR công khai (có token), dán thẳng vào email hay trang web được. Ai có link là xem được QR'],
          ['install.appleInstallUrl', 'string', 'iPhone iOS 17.4 trở lên: bấm link là cài, không cần quét'],
          ['install.androidInstallUrl', 'string', 'Tương tự cho Android hỗ trợ'],
          ['install.apn', 'string | null', 'APN cần cài tay, nếu nhà mạng yêu cầu'],
          ['usage', 'object', 'Số đã lưu lần gần nhất (<code>updatedAt</code>). <code>totalMb</code> gồm cả data các lần topup. Muốn số mới nhất thì gọi <a href="#dung-luong">/usage</a>'],
          ['plan', 'object', 'Gói đã bán cho eSIM: điểm đến, nhà mạng, tốc độ, KYC, hotspot… cùng ý nghĩa như ở <a href="#danh-sach-goi">GET /plans</a>'],
          ['price', 'object', '<code>agentVnd</code>: số tiền bạn đã trả. <code>suggestedRetailVnd</code>: giá bán lẻ gợi ý'],
          ['device', 'object', '<code>eid</code> và <code>model</code> (dòng máy) đã cài eSIM, khi nhà mạng báo về'],
          ['phoneNumber', 'string | null', 'Số điện thoại của eSIM, với gói có số'],
          ['roaming', 'boolean | null', 'eSIM đang chuyển vùng hay dùng mạng trong nước, khi nhà mạng báo về'],
          ['openReport', 'string | null', '<code>fault</code>: có báo lỗi đang xử lý. <code>refund</code>: có yêu cầu hoàn tiền đang xử lý'],
        ],
        responses: [
          {
            name: 'Thành công',
            status: 200,
            body: Object.assign({}, ESIM, {
              topupOrders: ['PTN-TOPUP-261201091502113-KQWZTA'],
              topups: [
                {
                  orderNumber: 'PTN-TOPUP-261201091502113-KQWZTA',
                  status: 'completed',
                  packageName: '1 GB - 7 ngày',
                  dataText: '1 GB',
                  durationDays: 7,
                  isUnlimited: false,
                  totalVnd: 50000,
                  refundedVnd: 0,
                  createdAt: '2026-12-01T09:15:02.113Z',
                },
              ],
            }),
          },
          { name: 'Không có eSIM', status: 404, body: apiError('esim_not_found', 'Không tìm thấy eSIM ' + ICCID + '.') },
        ],
      },
      {
        id: 'qr-esim',
        kind: 'endpoint',
        method: 'GET',
        path: '/esims/{iccid}/qrcode',
        title: 'Ảnh QR',
        binary: true,
        desc:
          '<p>Ảnh QR dạng PNG. Lệnh này cần key như mọi lệnh khác, nên chỉ gọi từ máy chủ của bạn rồi chuyển ảnh cho khách. Muốn nhúng thẳng vào trang hay email thì dùng <code>install.qrCodeUrl</code>.</p>',
        pathParams: [['iccid', 'string', 'ICCID của eSIM', ICCID]],
        query: [['size', 'integer', 'Cạnh ảnh 128–1024 px, mặc định 512', '512']],
        sampleQuery: '?size=512',
        responses: [
          { name: 'Ảnh PNG', status: 200, raw: 'HTTP/1.1 200 OK\nContent-Type: image/png\nCache-Control: no-store\n\n<dữ liệu ảnh PNG>' },
          { name: 'Chưa có mã', status: 409, body: apiError('esim_not_ready', 'eSIM chưa có mã kích hoạt nên chưa có QR.') },
        ],
      },
      {
        id: 'dung-luong',
        kind: 'endpoint',
        method: 'GET',
        path: '/esims/{iccid}/usage',
        title: 'Dung lượng đã dùng',
        rate: 'supplier',
        desc:
          '<p>Hỏi trực tiếp nhà mạng dung lượng đã dùng. Chậm hơn các lệnh khác (1–3 giây) và tính vào nhóm <code>supplier</code> (30 lần/phút).</p>' +
          '<p>Gói có nghe gọi / SMS thì <code>voice</code> là <code>{ totalMinutes, remainingMinutes }</code>, <code>sms</code> là <code>{ total, remaining }</code>. Một số nhà mạng không trả số liệu theo thời gian thực; khi đó bạn nhận số lưu gần nhất.</p>',
        pathParams: [['iccid', 'string', 'ICCID của eSIM', ICCID]],
        responses: [
          {
            name: 'Thành công',
            status: 200,
            body: {
              iccid: ICCID,
              isUnlimited: false,
              usedMb: 412,
              remainingMb: 612,
              totalMb: 1024,
              voice: null,
              sms: null,
              status: 'ACTIVE',
              activatedAt: '2026-11-30T01:12:00.000Z',
              expiresAt: '2026-12-07T01:12:00.000Z',
              checkedAt: '2026-12-02T08:00:00.000Z',
            },
          },
          { name: 'Nhà mạng gián đoạn', status: 503, body: apiError('service_unavailable', 'Nhà mạng đang gián đoạn, thử lại sau ít phút.') },
        ],
      },
      {
        id: 'gui-lai-email-esim',
        kind: 'endpoint',
        method: 'POST',
        path: '/esims/{iccid}/resend-email',
        title: 'Gửi lại email QR của eSIM',
        rate: 'write',
        desc: '<p>Gửi lại email QR của riêng eSIM này. eSIM đã hoàn tiền không gửi lại được.</p>',
        pathParams: [['iccid', 'string', 'ICCID của eSIM', ICCID]],
        responses: [{ name: 'Đã gửi', status: 200, body: { iccid: ICCID, sent: 1 } }],
      },
      {
        id: 'bao-loi-esim',
        kind: 'endpoint',
        method: 'POST',
        path: '/esims/{iccid}/reports',
        title: 'Báo lỗi / yêu cầu hoàn tiền',
        rate: 'write',
        desc:
          '<p>Báo eSIM lỗi hoặc yêu cầu hoàn tiền. esim.vn xem xét và xử lý trong giờ làm việc; tiền chỉ về ví khi được duyệt, lúc đó bạn nhận <code>order.refunded</code>.</p>' +
          '<p><code>reason</code> càng cụ thể càng xử lý nhanh: máy gì, lỗi hiện chữ gì, đã thử gì.</p>',
        pathParams: [['iccid', 'string', 'ICCID của eSIM', ICCID]],
        body: [
          ['kind', 'string', true, '<code>fault</code> (báo lỗi) hoặc <code>refund</code> (yêu cầu hoàn tiền)'],
          ['reason', 'string', true, '5–2000 ký tự'],
        ],
        bodyExample: { kind: 'fault', reason: 'Khách quét QR báo mã đã được sử dụng. iPhone 15, iOS 18.1' },
        responses: [
          { name: 'Đã ghi nhận', status: 201, body: { reportId: 152, iccid: ICCID, kind: 'fault', status: 'pending', createdAt: '2026-11-29T05:02:11.000Z' } },
        ],
      },
    ],
  });

  // ========================================================= Topup

  D.groups.push({
    id: 'topup',
    title: 'Topup',
    items: [
      {
        id: 'goi-topup',
        kind: 'endpoint',
        method: 'GET',
        path: '/esims/{iccid}/topup-packages',
        title: 'Gói nạp thêm của eSIM',
        rate: 'supplier',
        desc:
          '<p>Nạp thêm data cho eSIM đã bán. Chỉ eSIM có <code>plan.supportsTopup: true</code> mới có gói topup, và danh sách gói phụ thuộc từng eSIM, nên luôn hỏi theo ICCID.</p>' +
          '<p><code>price.agentVnd</code> là số tiền bị trừ ví.</p>',
        pathParams: [['iccid', 'string', 'ICCID của eSIM', ICCID]],
        responses: [
          {
            name: 'Thành công',
            status: 200,
            body: {
              data: [
                { packageId: 'JP-1GB-7D', name: 'Japan 1 GB - 7 ngày', dataText: '1 GB', durationDays: 7, isUnlimited: false, price: { agentVnd: 52000, listVnd: 89000 }, purchasable: true },
              ],
            },
          },
        ],
      },
      {
        id: 'tao-topup',
        kind: 'endpoint',
        method: 'POST',
        path: '/esims/{iccid}/topups',
        title: 'Nạp thêm data',
        rate: 'write',
        idem: true,
        desc:
          '<p><b>Trừ ví ngay.</b> Trả về một đơn <code>type: "topup"</code>, dạng giống <a href="#tao-don">đơn eSIM</a>, nhưng <code>items</code> và <code>esims</code> rỗng, thông tin nằm trong <code>topup</code>.</p>' +
          '<p>Topup thường xong trong vài giây. Nếu nhà mạng lỗi, đơn ở <code>failed</code> và esim.vn sẽ nạp tiếp hoặc hoàn tiền.</p>',
        pathParams: [['iccid', 'string', 'ICCID của eSIM', ICCID]],
        body: [
          ['packageId', 'string', true, 'Lấy từ <a href="#goi-topup">gói nạp thêm</a>'],
          ['externalRef', 'string', false, 'Mã đơn bên bạn, không được trùng'],
        ],
        bodyExample: { packageId: 'JP-1GB-7D', externalRef: 'WEB-TOPUP-889' },
        responses: [
          {
            name: 'Đã nạp',
            status: 201,
            body: {
              orderNumber: 'PTN-261129111502117-KQ7MZA',
              externalRef: 'WEB-TOPUP-889',
              type: 'topup',
              status: 'completed',
              source: 'api',
              currency: 'VND',
              totalVnd: 52000,
              refundedVnd: 0,
              quantity: 1,
              esimCount: 0,
              recipientEmail: null,
              topup: { iccid: ICCID, packageName: 'Japan 1 GB - 7 ngày', dataText: '1 GB', durationDays: 7, isUnlimited: false },
              createdAt: '2026-11-29T04:15:02.117Z',
              updatedAt: '2026-11-29T04:15:04.880Z',
              items: [],
              esims: [],
            },
          },
          { name: 'Sai gói', status: 400, body: apiError('topup_package_not_found', 'Gói topup không có cho eSIM này.') },
        ],
        errors: ['insufficient_balance', 'topup_package_not_found', 'duplicate_external_ref', 'request_in_progress', 'outcome_unknown'],
      },
    ],
  });

  // ========================================================= Webhook & sự kiện

  var VERIFY = {
    node:
      "const crypto = require('crypto');\nconst express = require('express');\nconst app = express();\n\nconst SECRET = process.env.ESIM_WEBHOOK_SECRET; // whsec_...\n\napp.post('/webhooks/esim', express.raw({ type: 'application/json' }), (req, res) => {\n  const raw = req.body.toString('utf8');\n  const header = req.get('X-Esim-Signature') || '';\n  const parts = Object.fromEntries(header.split(',').map((p) => p.split('=')));\n  const t = Number(parts.t);\n\n  const expected = crypto.createHmac('sha256', SECRET).update(`${t}.${raw}`).digest('hex');\n  const ok =\n    parts.v1 &&\n    parts.v1.length === expected.length &&\n    crypto.timingSafeEqual(Buffer.from(parts.v1), Buffer.from(expected)) &&\n    Math.abs(Date.now() / 1000 - t) < 300;\n  if (!ok) return res.status(400).send('bad signature');\n\n  const event = JSON.parse(raw);\n  // Đã xử lý event.id này rồi thì bỏ qua.\n  queue.push(event);\n  res.sendStatus(200);\n});",
    php:
      "<?php\n$secret = getenv('ESIM_WEBHOOK_SECRET');\n$raw = file_get_contents('php://input');\n$header = $_SERVER['HTTP_X_ESIM_SIGNATURE'] ?? '';\n\n$parts = [];\nforeach (explode(',', $header) as $p) {\n    [$k, $v] = array_pad(explode('=', $p, 2), 2, '');\n    $parts[trim($k)] = trim($v);\n}\n$t = (int)($parts['t'] ?? 0);\n$expected = hash_hmac('sha256', $t . '.' . $raw, $secret);\n\nif (!hash_equals($expected, $parts['v1'] ?? '') || abs(time() - $t) > 300) {\n    http_response_code(400);\n    exit('bad signature');\n}\n\n$event = json_decode($raw, true);\n// Đưa vào hàng đợi, bỏ qua nếu $event['id'] đã gặp\nhttp_response_code(200);\necho 'ok';",
    python:
      'import hmac, hashlib, os, time\nfrom flask import Flask, request, abort\n\napp = Flask(__name__)\nSECRET = os.environ["ESIM_WEBHOOK_SECRET"].encode()\n\n@app.post("/webhooks/esim")\ndef esim_webhook():\n    raw = request.get_data()  # bytes, chưa parse\n    parts = dict(p.split("=", 1) for p in request.headers.get("X-Esim-Signature", "").split(",") if "=" in p)\n    t = int(parts.get("t", 0))\n    expected = hmac.new(SECRET, f"{t}.".encode() + raw, hashlib.sha256).hexdigest()\n    if not hmac.compare_digest(expected, parts.get("v1", "")) or abs(time.time() - t) > 300:\n        abort(400)\n    event = request.get_json()\n    # Xử lý, bỏ qua nếu event["id"] đã gặp\n    return "ok", 200',
    curl:
      '# Kiểm tra tay một webhook đã lưu (body.json là body thô nhận được)\nSECRET=\'whsec_...\'\nT=1795923470            # phần t= trong X-Esim-Signature\nprintf \'%s.%s\' "$T" "$(cat body.json)" \\\n  | openssl dgst -sha256 -hmac "$SECRET" | awk \'{print $NF}\'\n# So kết quả với phần v1= trong header',
  };

  D.groups.push({
    id: 'webhook',
    title: 'Webhook',
    items: [
      {
        id: 'nhan-webhook',
        kind: 'page',
        title: 'Nhận webhook',
        html:
          '<p>Mỗi khi đơn hay eSIM của bạn đổi trạng thái, esim.vn ghi một <b>sự kiện</b>. Bạn nhận sự kiện bằng một trong hai cách:</p>' +
          '<ul><li><b>Webhook</b> (khuyên dùng): esim.vn gọi <code>POST</code> tới địa chỉ của bạn.</li>' +
          '<li><b>Hỏi định kỳ</b>: gọi <a href="#danh-sach-su-kien">GET /events</a> mỗi 30–60 giây.</li></ul>' +
          '<p>Nên dùng cả hai: webhook để nhanh, <code>GET /events</code> mỗi giờ để chắc không sót.</p>' +
          '<h3>Thiết lập</h3>' +
          '<p>Cổng đối tác → <b>Kết nối API</b> → tab <b>Webhook</b> → <b>Thêm webhook</b>, hoặc gọi <a href="#tao-webhook">POST /webhooks</a>. Sau khi lưu bạn nhận <b>signing secret</b> dạng <code>whsec_…</code> để kiểm tra chữ ký. Webhook thuộc môi trường của key đã tạo nó: webhook sandbox không nhận sự kiện thật.</p>' +
          '<p>Yêu cầu với URL:</p>' +
          '<ul>' +
          '<li><code>https://</code>, cổng 443, tên miền công khai (không dùng IP, không dùng địa chỉ nội bộ).</li>' +
          '<li>Trả mã <code>2xx</code> trong vòng <b>10 giây</b>. Xử lý lâu thì lưu sự kiện vào hàng đợi rồi trả <code>200</code> ngay.</li>' +
          '<li>Chuyển hướng (3xx) không được theo, tính là lỗi.</li>' +
          '<li>Tối đa 5 webhook cho mỗi môi trường.</li>' +
          '</ul>' +
          '<h3>Header của một lần gửi</h3>' +
          '<table><thead><tr><th>Header</th><th>Ý nghĩa</th></tr></thead><tbody>' +
          '<tr><td><code>X-Esim-Event</code></td><td>Loại sự kiện</td></tr>' +
          '<tr><td><code>X-Esim-Event-Id</code></td><td>Mã sự kiện, giống <code>id</code> trong body. Dùng để bỏ bản trùng</td></tr>' +
          '<tr><td><code>X-Esim-Delivery</code></td><td>Mã lần gửi, khớp với lịch sử gửi trong Cổng</td></tr>' +
          '<tr><td><code>X-Esim-Signature</code></td><td>Chữ ký, dạng <code>t=&lt;unix giây&gt;,v1=&lt;hex&gt;</code></td></tr>' +
          '</tbody></table>' +
          '<h3 id="kiem-tra-chu-ky">Kiểm tra chữ ký</h3>' +
          '<p>Ai cũng có thể gửi request tới URL webhook của bạn, nên <b>luôn kiểm tra chữ ký</b> trước khi tin nội dung:</p>' +
          '<pre class="inline">v1 = HMAC_SHA256(secret, t + "." + body)</pre>' +
          '<p><code>body</code> là <b>chuỗi thô</b> nhận được, chưa parse JSON. Parse rồi stringify lại sẽ ra chuỗi khác và chữ ký không khớp. Từ chối nếu <code>t</code> lệch quá 5 phút so với giờ máy chủ của bạn, để chặn kẻ gửi lại webhook cũ. Mã mẫu ở cột bên phải đổi theo ngôn ngữ bạn chọn.</p>' +
          '<h3>Gửi lại và trùng lặp</h3>' +
          '<ul>' +
          '<li>Không nhận được <code>2xx</code> thì esim.vn gửi lại sau 1 phút, 5 phút, 30 phút, 2 giờ, 5 giờ, 10 giờ, 24 giờ: tổng 8 lần trong khoảng 42 giờ.</li>' +
          '<li>Cùng một sự kiện có thể tới <b>hơn một lần</b> (ví dụ máy chủ của bạn nhận rồi nhưng trả lời chậm quá 10 giây). Dùng <code>id</code> để bỏ bản trùng.</li>' +
          '<li>Thứ tự tới không được đảm bảo tuyệt đối. Khi cần trạng thái chính xác, gọi <a href="#chi-tiet-don">GET /orders/{orderNumber}</a>.</li>' +
          '<li>Webhook lỗi 50 lần liên tiếp sẽ tự tắt (Cổng hiện lý do). Sửa máy chủ rồi bật lại; sự kiện trong lúc tắt vẫn lấy được qua <code>GET /events</code>.</li>' +
          '</ul>',
        right: [
          {
            title: 'Request esim.vn gửi tới bạn',
            raw:
              'POST /webhooks/esim HTTP/1.1\nContent-Type: application/json\nUser-Agent: esim.vn-webhooks/1.0\nX-Esim-Event: order.completed\nX-Esim-Event-Id: evt_8RkQ2mZ0xVb4N7cT1yW5sA3d\nX-Esim-Delivery: 1842\nX-Esim-Signature: t=1795923470,v1=5d1f0c8a3e…',
          },
          {
            title: 'Body',
            json: {
              id: 'evt_8RkQ2mZ0xVb4N7cT1yW5sA3d',
              type: 'order.completed',
              mode: 'live',
              createdAt: '2026-11-29T03:39:30.114Z',
              data: { order: { orderNumber: ORDER_NO, status: 'completed', esims: ['…'] } },
            },
          },
          { title: 'Kiểm tra chữ ký', code: VERIFY },
        ],
      },
      {
        id: 'loai-su-kien',
        kind: 'page',
        title: 'Các loại sự kiện',
        html:
          '<table><thead><tr><th>type</th><th>Khi nào</th><th><code>data</code> chứa</th></tr></thead><tbody>' +
          '<tr><td><code>order.created</code></td><td>Vừa đặt đơn hoặc topup, ví đã bị trừ</td><td><code>order</code></td></tr>' +
          '<tr><td><code>order.completed</code></td><td>Đơn eSIM đã cấp đủ</td><td><code>order</code> (có <code>esims</code>)</td></tr>' +
          '<tr><td><code>order.failed</code></td><td>Đơn eSIM không cấp được, chờ esim.vn xử lý</td><td><code>order</code></td></tr>' +
          '<tr><td><code>order.cancelled</code></td><td>Đơn bị huỷ</td><td><code>order</code></td></tr>' +
          '<tr><td><code>order.refunded</code></td><td>Có thêm tiền hoàn cho đơn (một phần hoặc toàn bộ)</td><td><code>order</code> (xem <code>refundedVnd</code>)</td></tr>' +
          '<tr><td><code>esim.ready</code></td><td>Một eSIM đã có mã kích hoạt, giao được cho khách</td><td><code>esim</code></td></tr>' +
          '<tr><td><code>esim.activated</code></td><td>Khách đã kích hoạt / bắt đầu dùng eSIM</td><td><code>esim</code></td></tr>' +
          '<tr><td><code>topup.completed</code></td><td>Topup đã nạp</td><td><code>order</code></td></tr>' +
          '<tr><td><code>topup.failed</code></td><td>Topup không nạp được</td><td><code>order</code></td></tr>' +
          '<tr><td><code>webhook.test</code></td><td>Bạn bấm "Gửi thử" hoặc gọi lệnh test</td><td><code>message</code></td></tr>' +
          '</tbody></table>' +
          '<p>Sự kiện chỉ có cho đơn tạo sau thời điểm tài khoản được bật API, và gồm cả đơn đặt trong Cổng đối tác.</p>' +
          '<p>Đơn nhiều eSIM sẽ có nhiều <code>esim.ready</code> trước rồi mới tới <code>order.completed</code>. Nếu chỉ cần biết khi nào giao được cả đơn, nghe <code>order.completed</code> là đủ.</p>',
        right: [{ title: 'Ví dụ esim.ready', json: EVENT }],
      },
      {
        id: 'danh-sach-webhook',
        kind: 'endpoint',
        method: 'GET',
        path: '/webhooks',
        title: 'Danh sách webhook',
        desc: '<p>Các webhook thuộc môi trường của key đang gọi. <code>events: ["*"]</code> nghĩa là nhận mọi sự kiện.</p>',
        responses: [{ name: 'Thành công', status: 200, body: { data: [WEBHOOK] } }],
      },
      {
        id: 'tao-webhook',
        kind: 'endpoint',
        method: 'POST',
        path: '/webhooks',
        title: 'Tạo webhook',
        desc: '<p>Tạo webhook trong môi trường của key đang gọi. Response có <code>secret</code>: lưu lại để kiểm tra chữ ký.</p>',
        body: [
          ['url', 'string', true, '<code>https://</code>, tên miền công khai, tối đa 500 ký tự'],
          ['events', 'string[]', false, 'Loại sự kiện muốn nhận. Bỏ trống hoặc <code>["*"]</code> là nhận tất cả'],
          ['description', 'string', false, 'Ghi chú, tối đa 200 ký tự'],
        ],
        bodyExample: { url: 'https://shop-cua-ban.vn/webhooks/esim', events: ['order.completed', 'esim.ready'], description: 'Máy chủ web chính' },
        responses: [
          { name: 'Đã tạo', status: 201, body: Object.assign({}, WEBHOOK, { secret: 'whsec_3nV8qL2xT9mB4cR7yK1wZ5aD6hJ0sF2u' }) },
          { name: 'URL không hợp lệ', status: 422, body: apiError('validation_failed', 'url phải là địa chỉ https:// công khai.') },
        ],
      },
      {
        id: 'chi-tiet-webhook',
        kind: 'endpoint',
        method: 'GET',
        path: '/webhooks/{id}',
        title: 'Một webhook',
        desc: '<p>Không kèm <code>secret</code>. Mất secret thì <a href="#doi-secret">đổi secret</a>.</p>',
        pathParams: [['id', 'integer', 'Mã webhook', '12']],
        responses: [
          { name: 'Thành công', status: 200, body: WEBHOOK },
          { name: 'Không có', status: 404, body: apiError('webhook_not_found', 'Không tìm thấy webhook này.') },
        ],
      },
      {
        id: 'sua-webhook',
        kind: 'endpoint',
        method: 'PATCH',
        path: '/webhooks/{id}',
        title: 'Sửa webhook',
        desc: '<p>Chỉ gửi trường muốn đổi. Bật lại webhook đã tự tắt bằng <code>isActive: true</code>.</p>',
        pathParams: [['id', 'integer', 'Mã webhook', '12']],
        body: [
          ['url', 'string', false, 'Địa chỉ mới'],
          ['events', 'string[]', false, 'Danh sách sự kiện mới'],
          ['description', 'string', false, 'Ghi chú'],
          ['isActive', 'boolean', false, 'Bật / tắt'],
        ],
        bodyExample: { isActive: true },
        responses: [{ name: 'Thành công', status: 200, body: WEBHOOK }],
      },
      {
        id: 'xoa-webhook',
        kind: 'endpoint',
        method: 'DELETE',
        path: '/webhooks/{id}',
        title: 'Xoá webhook',
        desc: '<p>Xoá luôn, không gửi tiếp các lần đang chờ.</p>',
        pathParams: [['id', 'integer', 'Mã webhook', '12']],
        responses: [{ name: 'Đã xoá', status: 200, body: { id: 12, deleted: true } }],
      },
      {
        id: 'doi-secret',
        kind: 'endpoint',
        method: 'POST',
        path: '/webhooks/{id}/rotate-secret',
        title: 'Đổi secret',
        desc: '<p>Tạo secret mới. <b>Secret cũ hết hiệu lực ngay</b>, nên cập nhật cấu hình máy chủ của bạn liền sau đó.</p>',
        pathParams: [['id', 'integer', 'Mã webhook', '12']],
        responses: [{ name: 'Thành công', status: 200, body: Object.assign({}, WEBHOOK, { secret: 'whsec_Q7pX1vN4kT8bM2cW6yR0zA5dL9hJ3sE1' }) }],
      },
      {
        id: 'gui-thu-webhook',
        kind: 'endpoint',
        method: 'POST',
        path: '/webhooks/{id}/test',
        title: 'Gửi thử',
        desc: '<p>Gửi sự kiện <code>webhook.test</code> ngay và trả lại máy chủ của bạn đã trả lời thế nào.</p>',
        pathParams: [['id', 'integer', 'Mã webhook', '12']],
        responses: [
          { name: 'Máy chủ nhận', status: 200, body: { eventId: 'evt_T3kW9xQ1mV7bN2cR5yZ8aL4d', delivered: true, statusCode: 200, error: null, durationMs: 184 } },
          { name: 'Máy chủ lỗi', status: 200, body: { eventId: 'evt_P6hS2nF8kD1mX4bV7cQ9wZ3t', delivered: false, statusCode: 500, error: 'Máy chủ trả 500', durationMs: 231 } },
        ],
      },
      {
        id: 'lich-su-gui',
        kind: 'endpoint',
        method: 'GET',
        path: '/webhooks/{id}/deliveries',
        title: 'Lịch sử gửi',
        desc: '<p>Từng sự kiện đã gửi tới webhook này: trạng thái, số lần thử, mã HTTP và lỗi gần nhất. <code>status</code> là <code>pending</code> (đang chờ gửi lại), <code>succeeded</code> hoặc <code>failed</code> (đã bỏ cuộc).</p>',
        pathParams: [['id', 'integer', 'Mã webhook', '12']],
        query: [
          ['status', 'string', '<code>pending</code>, <code>succeeded</code>, <code>failed</code>', 'failed'],
          ['limit', 'integer', 'Tối đa 200, mặc định 50', '50'],
        ],
        sampleQuery: '?status=failed',
        responses: [
          {
            name: 'Thành công',
            status: 200,
            body: {
              data: [
                {
                  id: 1842,
                  eventId: 'evt_8RkQ2mZ0xVb4N7cT1yW5sA3d',
                  eventType: 'order.completed',
                  status: 'pending',
                  attempts: 2,
                  nextAttemptAt: '2026-11-29T04:09:30.000Z',
                  lastStatusCode: 502,
                  lastError: 'Máy chủ trả 502',
                  lastResponseBody: 'Bad Gateway',
                  lastAttemptAt: '2026-11-29T03:44:30.000Z',
                  deliveredAt: null,
                  createdAt: '2026-11-29T03:39:30.114Z',
                },
              ],
            },
          },
        ],
      },
      {
        id: 'gui-lai-webhook',
        kind: 'endpoint',
        method: 'POST',
        path: '/webhooks/{id}/deliveries/{deliveryId}/redeliver',
        title: 'Gửi lại một lần',
        desc: '<p>Gửi lại ngay một lần gửi cũ (kể cả đã bỏ cuộc) và trả kết quả.</p>',
        pathParams: [
          ['id', 'integer', 'Mã webhook', '12'],
          ['deliveryId', 'integer', 'Mã lần gửi', '1842'],
        ],
        responses: [{ name: 'Thành công', status: 200, body: { delivered: true, statusCode: 200, error: null, durationMs: 142 } }],
      },
    ],
  });

  D.groups.push({
    id: 'su-kien',
    title: 'Sự kiện',
    items: [
      {
        id: 'danh-sach-su-kien',
        kind: 'endpoint',
        method: 'GET',
        path: '/events',
        title: 'Lấy sự kiện',
        desc:
          '<p>Trả sự kiện <b>cũ trước, mới sau</b>. Lưu <code>nextCursor</code> của lần trước và truyền lại ở lần sau, bạn chỉ nhận cái mới. <code>nextCursor</code> vẫn có giá trị khi hết dữ liệu: lần sau gọi lại với nó.</p>' +
          '<p>Sự kiện được giữ ít nhất 90 ngày.</p>',
        query: [
          ['limit', 'integer', 'Tối đa 200, mặc định 50', '100'],
          ['cursor', 'string', '<code>nextCursor</code> lần trước', 'YzoxNw'],
          ['after', 'string', 'Bắt đầu sau một sự kiện cụ thể', 'evt_8RkQ2mZ0xVb4N7cT1yW5sA3d'],
          ['type', 'string', 'Lọc một loại sự kiện', 'order.completed'],
        ],
        sampleQuery: '?limit=100&cursor=YzoxNw',
        responses: [{ name: 'Thành công', status: 200, body: { data: [EVENT], hasMore: false, nextCursor: 'YzoxOA' } }],
      },
      {
        id: 'chi-tiet-su-kien',
        kind: 'endpoint',
        method: 'GET',
        path: '/events/{eventId}',
        title: 'Một sự kiện',
        pathParams: [['eventId', 'string', 'Mã sự kiện', 'evt_8RkQ2mZ0xVb4N7cT1yW5sA3d']],
        responses: [
          { name: 'Thành công', status: 200, body: EVENT },
          { name: 'Không có', status: 404, body: apiError('event_not_found', 'Không tìm thấy sự kiện evt_8RkQ2mZ0xVb4N7cT1yW5sA3d.') },
        ],
      },
      {
        id: 'danh-sach-loai-su-kien',
        kind: 'endpoint',
        method: 'GET',
        path: '/event-types',
        title: 'Danh sách loại sự kiện',
        desc: '<p>Các giá trị dùng được trong <code>events</code> của webhook.</p>',
        responses: [
          {
            name: 'Thành công',
            status: 200,
            body: { data: ['order.created', 'order.completed', 'order.failed', 'order.cancelled', 'order.refunded', 'esim.ready', 'esim.activated', 'topup.completed', 'topup.failed'] },
          },
        ],
      },
    ],
  });

  // ========================================================= Sandbox

  D.groups.push({
    id: 'sandbox',
    title: 'Sandbox',
    items: [
      {
        id: 'sandbox-gioi-thieu',
        kind: 'page',
        title: 'Thử nghiệm với sandbox',
        html:
          '<p>Key <code>esk_test_…</code> chạy toàn bộ API trên sandbox:</p>' +
          '<ul>' +
          '<li>Bảng giá, giá đại lý, báo giá: <b>thật</b>, giống hệt key live.</li>' +
          '<li>Đặt đơn, topup: <b>giả</b>. Không gọi nhà mạng, không trừ ví thật, không gửi email.</li>' +
          '<li>Ví sandbox bắt đầu với 100.000.000 đ, trừ dần theo đơn sandbox.</li>' +
          '<li>Sự kiện và webhook: <b>thật</b> (webhook phải tạo ở chế độ sandbox).</li>' +
          '<li>eSIM giả có ICCID bắt đầu bằng <code>8999</code>, SM-DP+ <code>sandbox.esim.vn</code>. QR quét được nhưng điện thoại sẽ báo không cài được, đó là điều bình thường.</li>' +
          '</ul>' +
          '<h3>Chọn kết quả bằng email khách</h3>' +
          '<table><thead><tr><th><code>recipientEmail</code></th><th>Kết quả</th></tr></thead><tbody>' +
          '<tr><td><code>fail@&lt;bất kỳ&gt;</code></td><td>Đơn <code>failed</code>, không có eSIM. Gọi <code>retry</code> sẽ thành công</td></tr>' +
          '<tr><td><code>slow@&lt;bất kỳ&gt;</code></td><td>Đơn <code>processing</code> 30 giây rồi mới <code>completed</code>. Dùng để thử luồng chờ webhook</td></tr>' +
          '<tr><td>Địa chỉ khác hoặc bỏ trống</td><td>Đơn <code>completed</code> ngay</td></tr>' +
          '</tbody></table>' +
          '<h3>Gói topup sandbox</h3>' +
          '<p>Cố định: <code>SANDBOX-1GB-7D</code> (50.000 đ), <code>SANDBOX-3GB-15D</code> (120.000 đ), <code>SANDBOX-UNL-5D</code> (150.000 đ).</p>' +
          '<p>Gọi các lệnh <code>/sandbox/*</code> bằng key live sẽ nhận <code>403 sandbox_only</code>.</p>',
        right: [
          {
            title: 'Thử đơn lỗi rồi gọi lại',
            code: {
              curl:
                "curl -X POST 'https://api.esim.vn/api/v1/partner-api/orders' \\\n  -H 'Authorization: Bearer {{TESTKEY}}' \\\n  -H 'Content-Type: application/json' \\\n  -d '{\"items\":[{\"planId\":10242,\"quantity\":1}],\"recipientEmail\":\"fail@example.com\"}'\n\n# Đơn trả về status \"failed\". Gọi lại:\ncurl -X POST 'https://api.esim.vn/api/v1/partner-api/orders/PTN-…/retry' \\\n  -H 'Authorization: Bearer {{TESTKEY}}'",
            },
          },
        ],
      },
      {
        id: 'sandbox-kich-hoat',
        kind: 'endpoint',
        method: 'POST',
        path: '/sandbox/esims/{iccid}/activate',
        title: 'Giả lập kích hoạt',
        sandbox: true,
        desc: '<p>eSIM sandbox chuyển sang <code>active</code> và phát sự kiện <code>esim.activated</code>.</p>',
        pathParams: [['iccid', 'string', 'ICCID eSIM sandbox', '8999000000000123456']],
        responses: [
          {
            name: 'Thành công',
            status: 200,
            body: Object.assign({}, ESIM, {
              iccid: '8999000000000123456',
              status: 'active',
              activatedAt: '2026-11-29T05:00:00.000Z',
              install: Object.assign({}, ESIM.install, {
                smdpAddress: 'sandbox.esim.vn',
                lpa: 'LPA:1$sandbox.esim.vn$SBX-4F2KQ9',
                activationCode: 'SBX-4F2KQ9',
              }),
            }),
          },
          { name: 'Dùng key live', status: 403, body: apiError('sandbox_only', 'Lệnh này chỉ dùng với key thử nghiệm (esk_test_…).') },
        ],
      },
      {
        id: 'sandbox-reset',
        kind: 'endpoint',
        method: 'POST',
        path: '/sandbox/reset',
        title: 'Xoá dữ liệu sandbox',
        sandbox: true,
        desc: '<p>Xoá mọi đơn, eSIM, sự kiện sandbox; ví sandbox về 100.000.000 đ. Không đụng tới dữ liệu thật.</p>',
        responses: [{ name: 'Thành công', status: 200, body: { deletedOrders: 14, balanceVnd: 100000000 } }],
      },
    ],
  });

  // ========================================================= Tham khảo

  var ERR_ROWS = [
    [400, 'bad_request', 'Request bị từ chối vì lý do nghiệp vụ, đọc <code>message</code>', 'Sửa theo <code>message</code>'],
    [400, 'order_rejected', 'Có dòng không đặt được (gói ngừng bán, chưa có giá…)', 'Xem <code>details.items</code>'],
    [400, 'order_not_cancellable', 'Đơn đã cấp eSIM hoặc nhà mạng đã nhận', 'Dùng báo lỗi / yêu cầu hoàn tiền'],
    [400, 'retry_not_available', 'Đơn không có dòng nào gọi lại được', 'Liên hệ esim.vn'],
    [400, 'topup_package_not_found', 'Gói topup không có cho eSIM này', 'Lấy lại danh sách gói'],
    [400, 'invalid_cursor', '<code>cursor</code> hoặc <code>after</code> không hợp lệ', 'Dùng đúng <code>nextCursor</code> nhận được'],
    [400, 'invalid_date', '<code>from</code>/<code>to</code> sai định dạng', '<code>YYYY-MM-DD</code> hoặc ISO 8601'],
    [400, 'invalid_idempotency_key', 'Idempotency-Key dài quá 255 ký tự', ''],
    [401, 'missing_api_key', 'Không gửi key', ''],
    [401, 'invalid_api_key', 'Key sai hoặc không tồn tại', ''],
    [401, 'key_revoked', 'Key đã bị thu hồi', 'Tạo key mới'],
    [402, 'insufficient_balance', 'Ví không đủ tiền', 'Nạp ví. <code>details</code> có <code>requiredVnd</code>, <code>balanceVnd</code>'],
    [403, 'api_not_enabled', 'Tài khoản chưa được bật API', 'Liên hệ esim.vn'],
    [403, 'account_inactive', 'Tài khoản đối tác đang tạm khoá', 'Liên hệ esim.vn'],
    [403, 'ip_not_allowed', 'Gọi từ IP không nằm trong danh sách của key', 'Sửa danh sách IP trong Cổng'],
    [403, 'sandbox_only', 'Lệnh chỉ dùng với key thử nghiệm', ''],
    [404, 'plan_not_found', 'Không có gói, hoặc gói đã ngừng bán', ''],
    [404, 'order_not_found', 'Không có đơn, hoặc đơn không thuộc tài khoản của bạn', ''],
    [404, 'esim_not_found', 'Không có eSIM, hoặc eSIM không thuộc tài khoản của bạn', ''],
    [404, 'event_not_found', 'Không có sự kiện', ''],
    [404, 'webhook_not_found', 'Không có webhook', ''],
    [404, 'delivery_not_found', 'Không có lần gửi', ''],
    [404, 'not_found', 'Địa chỉ không tồn tại', 'Kiểm tra lại đường dẫn'],
    [409, 'duplicate_external_ref', '<code>externalRef</code> đã dùng. <code>details.orderNumber</code> là đơn cũ', 'Lấy đơn cũ thay vì đặt mới'],
    [409, 'request_in_progress', 'Cùng Idempotency-Key đang chạy', 'Đợi vài giây, gửi lại'],
    [409, 'outcome_unknown', 'Lần trước lỗi giữa chừng, chưa rõ đã tạo đơn chưa', 'Tra <code>GET /orders?externalRef=</code>'],
    [409, 'esim_not_ready', 'eSIM chưa có mã kích hoạt', 'Đợi <code>esim.ready</code>'],
    [422, 'validation_failed', 'Dữ liệu sai, <code>message</code> chỉ ra trường nào', ''],
    [422, 'idempotency_key_reused', 'Cùng Idempotency-Key nhưng body khác', 'Mỗi đơn một key mới'],
    [429, 'rate_limited', 'Gọi quá nhanh', 'Đợi <code>Retry-After</code> giây'],
    [500, 'internal_error', 'Lỗi phía esim.vn', 'Thử lại; lặp lại thì gửi <code>requestId</code> cho esim.vn'],
    [503, 'service_unavailable', 'Nhà mạng đang gián đoạn', 'Thử lại sau ít phút'],
  ];
  D.errorCodes = ERR_ROWS;

  D.groups.push({
    id: 'tham-khao',
    title: 'Tham khảo',
    items: [
      {
        id: 'ma-loi',
        kind: 'page',
        title: 'Bảng mã lỗi',
        html:
          '<table class="errors"><thead><tr><th>HTTP</th><th>code</th><th>Nghĩa</th><th>Xử lý</th></tr></thead><tbody>' +
          ERR_ROWS.map(function (r) {
            return '<tr id="err-' + r[1] + '"><td>' + r[0] + '</td><td><code>' + r[1] + '</code></td><td>' + r[2] + '</td><td>' + r[3] + '</td></tr>';
          }).join('') +
          '</tbody></table>' +
          '<div class="note warn">Gặp <code>5xx</code> hoặc mất kết nối giữa chừng lúc đặt đơn: <b>đừng đặt lại ngay bằng key mới</b>. Gửi lại cùng <code>Idempotency-Key</code>, hoặc tra theo <code>externalRef</code> trước.</div>',
        right: [
          {
            title: 'Xử lý lỗi khi đặt đơn',
            code: {
              node:
                "try {\n  return await esim('POST', '/orders', body, { idempotencyKey });\n} catch (err) {\n  switch (err.code) {\n    case 'insufficient_balance':\n      notifyOps('Ví esim.vn không đủ tiền'); // báo người vận hành nạp ví\n      break;\n    case 'duplicate_external_ref': {\n      // Đơn đã có từ lần trước: lấy lại\n      const { data } = await esim('GET', `/orders?externalRef=${encodeURIComponent(ref)}`);\n      return data[0];\n    }\n    case 'request_in_progress':\n      await sleep(3000);\n      return retrySameKey();\n  }\n  throw err;\n}",
              php:
                "<?php\n$res = esim('POST', '/orders', $body, $idempotencyKey);\nif ($res['status'] >= 400) {\n    $code = $res['json']['error']['code'] ?? 'unknown';\n    if ($code === 'insufficient_balance') {\n        notify_ops('Ví esim.vn không đủ tiền');\n    } elseif ($code === 'duplicate_external_ref') {\n        $res = esim('GET', '/orders?externalRef=' . urlencode($ref));\n        return $res['json']['data'][0];\n    }\n    throw new RuntimeException($res['json']['error']['message'] ?? 'Lỗi API');\n}",
              python:
                "r = esim(\"POST\", \"/orders\", body, idempotency_key=key)\nif r.status_code >= 400:\n    code = r.json()[\"error\"][\"code\"]\n    if code == \"insufficient_balance\":\n        notify_ops(\"Ví esim.vn không đủ tiền\")\n    elif code == \"duplicate_external_ref\":\n        return esim(\"GET\", f\"/orders?externalRef={ref}\").json()[\"data\"][0]\n    r.raise_for_status()",
            },
          },
        ],
      },
      {
        id: 'cau-hoi',
        kind: 'page',
        title: 'Câu hỏi thường gặp',
        html:
          '<dl class="faq">' +
          '<dt>Gọi API từ JavaScript trên trình duyệt được không?</dt><dd>Không. Trình duyệt sẽ chặn (CORS), và quan trọng hơn là key sẽ lộ cho bất kỳ ai mở mã nguồn trang. Gọi từ máy chủ của bạn.</dd>' +
          '<dt>Khách trả tiền cho tôi, sao esim.vn lại trừ ví?</dt><dd>Bạn là người mua sỉ từ esim.vn. Khách thanh toán cho bạn theo giá bạn đặt; esim.vn trừ ví của bạn theo giá đại lý. Chênh lệch là lợi nhuận của bạn.</dd>' +
          '<dt>Nên lấy giá bán cho khách từ đâu?</dt><dd>Bạn tự quyết. <code>price.suggestedRetailVnd</code> là giá gợi ý, <code>price.listVnd</code> là giá esim.vn đang bán lẻ. Đừng bán thấp hơn <code>price.agentVnd</code>.</dd>' +
          '<dt>Đặt đơn xong mà <code>esims</code> rỗng?</dt><dd>Nhà mạng chưa trả eSIM. Đợi webhook <code>esim.ready</code> / <code>order.completed</code>, hoặc hỏi lại <code>GET /orders/{orderNumber}</code> mỗi 5–10 giây trong vài phút đầu.</dd>' +
          '<dt>Đơn <code>failed</code> thì tiền đi đâu?</dt><dd>Vẫn đang giữ cho đơn. Hệ thống tự gọi lại nhà mạng; bạn cũng có thể gọi <code>retry</code>. Nếu không cấp được, esim.vn hoàn tiền vào ví và bạn nhận <code>order.refunded</code>.</dd>' +
          '<dt>Có cần lưu QR bên tôi không?</dt><dd>Nên lưu <code>iccid</code> và <code>orderNumber</code>. QR, LPA lấy lại được bất cứ lúc nào qua <code>GET /esims/{iccid}</code>.</dd>' +
          '<dt>Một khách mua 3 eSIM cho 3 người khác nhau?</dt><dd>Một đơn 3 eSIM gửi chung một email. Nếu mỗi người cần nhận riêng, đặt 3 đơn, hoặc bỏ trống <code>recipientEmail</code> và tự gửi.</dd>' +
          '<dt>Gói theo ngày tính tiền thế nào?</dt><dd>Truyền <code>days</code> khi đặt. Giá không phải lúc nào cũng là giá 1 ngày nhân số ngày, nên luôn hỏi <code>POST /quotes</code> trước.</dd>' +
          '<dt>Tôi đổi hạng đối tác thì giá có đổi không?</dt><dd>Có. Giá đại lý tính theo hạng hiện tại tại thời điểm đặt. Làm mới bảng giá sau khi đổi hạng.</dd>' +
          '<dt>Đơn tạo trong Cổng đối tác có hiện trong API không?</dt><dd>Có, với <code>source: "portal"</code>, và có phát sự kiện như đơn qua API.</dd>' +
          '<dt>Có thông báo khi ví sắp hết tiền không?</dt><dd>Chưa có sự kiện riêng. Gọi <code>GET /balance</code> định kỳ và tự đặt ngưỡng cảnh báo.</dd>' +
          '</dl>',
      },
      {
        id: 'truoc-khi-chay-that',
        kind: 'page',
        title: 'Kiểm tra trước khi chạy thật',
        html:
          '<ul class="checklist">' +
          '<li>Key lưu trong biến môi trường trên máy chủ, không nằm trong mã nguồn hay git.</li>' +
          '<li>Key thật đã giới hạn IP máy chủ.</li>' +
          '<li>Mỗi lần đặt đơn / topup có <code>Idempotency-Key</code> riêng và <code>externalRef</code> là mã đơn của bạn.</li>' +
          '<li>Xử lý được đơn trả về <code>processing</code> (chưa có eSIM).</li>' +
          '<li>Webhook kiểm tra chữ ký, trả <code>200</code> trong dưới 10 giây, bỏ qua sự kiện trùng theo <code>id</code>.</li>' +
          '<li>Có đường dự phòng: gọi <code>GET /events</code> định kỳ phòng khi webhook bị lỡ.</li>' +
          '<li>Bắt được <code>insufficient_balance</code> và báo người vận hành nạp ví, không hiện lỗi kỹ thuật cho khách.</li>' +
          '<li>Gặp <code>5xx</code> / mất mạng khi đặt đơn thì gửi lại cùng <code>Idempotency-Key</code>, không đặt mới.</li>' +
          '<li>Bảng giá được lưu và làm mới định kỳ, không gọi <code>/plans</code> mỗi lượt khách.</li>' +
          '<li>QR chỉ hiện cho đúng khách đã mua.</li>' +
          '<li>Đã chạy đủ các tình huống trên sandbox: đơn thường, <code>fail@</code>, <code>slow@</code>, topup, kích hoạt, gửi thử webhook.</li>' +
          '<li>Đã tạo webhook ở chế độ <b>thật</b> (webhook sandbox không nhận sự kiện thật).</li>' +
          '</ul>',
        right: [
          {
            title: 'Hàm gọi API dùng chung',
            code: {
              node:
                "// Node 18+ có sẵn fetch\nconst BASE = 'https://api.esim.vn/api/v1/partner-api';\nconst KEY = process.env.ESIM_API_KEY; // {{KEY}}\n\nasync function esim(method, path, body, { idempotencyKey } = {}) {\n  const res = await fetch(BASE + path, {\n    method,\n    headers: {\n      Authorization: `Bearer ${KEY}`,\n      'Content-Type': 'application/json',\n      ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),\n    },\n    body: body ? JSON.stringify(body) : undefined,\n  });\n  const data = res.headers.get('content-type')?.includes('json') ? await res.json() : null;\n  if (!res.ok) {\n    const err = new Error(data?.error?.message || `HTTP ${res.status}`);\n    err.code = data?.error?.code;\n    err.status = res.status;\n    err.requestId = data?.requestId;\n    throw err;\n  }\n  return data;\n}",
              php:
                "<?php\nconst ESIM_BASE = 'https://api.esim.vn/api/v1/partner-api';\n\nfunction esim(string $method, string $path, ?array $body = null, ?string $idempotencyKey = null): array\n{\n    $headers = [\n        'Authorization: Bearer ' . getenv('ESIM_API_KEY'), // {{KEY}}\n        'Content-Type: application/json',\n    ];\n    if ($idempotencyKey) $headers[] = 'Idempotency-Key: ' . $idempotencyKey;\n\n    $ch = curl_init(ESIM_BASE . $path);\n    curl_setopt_array($ch, [\n        CURLOPT_CUSTOMREQUEST => $method,\n        CURLOPT_RETURNTRANSFER => true,\n        CURLOPT_HTTPHEADER => $headers,\n        CURLOPT_TIMEOUT => 60,\n    ]);\n    if ($body !== null) curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($body));\n    $raw = curl_exec($ch);\n    $status = curl_getinfo($ch, CURLINFO_HTTP_CODE);\n    curl_close($ch);\n    return ['status' => $status, 'json' => json_decode($raw, true)];\n}",
              python:
                'import os, requests\n\nBASE = "https://api.esim.vn/api/v1/partner-api"\nsession = requests.Session()\nsession.headers["Authorization"] = f"Bearer {os.environ[\'ESIM_API_KEY\']}"  # {{KEY}}\n\ndef esim(method, path, body=None, idempotency_key=None):\n    headers = {"Idempotency-Key": idempotency_key} if idempotency_key else {}\n    return session.request(method, BASE + path, json=body, headers=headers, timeout=60)',
            },
          },
        ],
      },
      {
        id: 'lich-su-thay-doi',
        kind: 'page',
        title: 'Lịch sử thay đổi',
        html:
          '<table><thead><tr><th>Ngày</th><th>Thay đổi</th></tr></thead><tbody>' +
          '<tr><td>29/11/2026</td><td>Phiên bản 1</td></tr>' +
          '<tr><td>12/12/2026</td><td>Thêm trường, không đổi trường cũ. <b>Gói</b>: <code>activationDeadline</code>, <code>appSupport</code>, <code>topupKind</code>, <code>hotspotAllowance</code>, <code>stockAvailable</code>, <code>isCheapest</code>, <code>countryCode</code>, link cờ đầy đủ; <code>GET /plans/{id}</code> có <code>dayPassPrices</code>. <b>eSIM</b>: <code>plan</code> đầy đủ, <code>price</code>, <code>recipientEmail</code>, <code>device</code>, <code>phoneNumber</code>, <code>roaming</code>, <code>openReport</code>, <code>usage.updatedAt</code>; chi tiết eSIM có <code>topups[]</code>. <b>Đơn</b>: <code>refunds[]</code>, <code>provisioning</code>, <code>suggestedRetailTotalVnd</code>, <code>items[].plan</code>, <code>items[].provisioning</code></td></tr>' +
          '</tbody></table>' +
          '<p>Thay đổi không làm hỏng tích hợp cũ (thêm trường, thêm loại sự kiện, thêm mã lỗi) có thể diễn ra bất cứ lúc nào, nên code của bạn hãy bỏ qua trường lạ thay vì báo lỗi. Thay đổi phá vỡ tương thích sẽ ra phiên bản mới (<code>/api/v2/…</code>) và được báo trước.</p>',
      },
    ],
  });

  window.ESIM_API_DOCS = D;
})();
