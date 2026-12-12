/*
 * Dựng trang tài liệu API từ window.ESIM_API_DOCS (data.js).
 * Không dùng thư viện ngoài: trang là file tĩnh, mở được ở bất cứ đâu.
 */
(function () {
  'use strict';

  // Tiếng Anh: en.js là bảng tra "câu tiếng Việt" -> "câu tiếng Anh". Câu chưa
  // dịch thì hiện tiếng Việt; chạy scripts/check-api-docs-en.mjs để tìm câu sót.
  var EN = document.documentElement.lang === 'en';
  var DICT = (EN && window.ESIM_API_DOCS_EN) || {};
  var BLOCK = /(<\/?(?:p|ul|ol|li|table|thead|tbody|tr|td|th|h3|h4|div|dl|dt|dd|pre)\b[^>]*>|\n)/;
  function tr(s) {
    if (!EN) return s;
    return s
      .split(BLOCK)
      .map(function (x) {
        var t = x.trim();
        return t && Object.prototype.hasOwnProperty.call(DICT, t) ? x.replace(t, function () { return DICT[t]; }) : x;
      })
      .join('');
  }
  /** Dịch cả cây nội dung, trừ ví dụ JSON: API trả đúng như vậy. */
  function trTree(v) {
    if (typeof v === 'string') return tr(v);
    if (Array.isArray(v)) return v.map(trTree);
    if (!v || typeof v !== 'object') return v;
    var o = {};
    Object.keys(v).forEach(function (k) {
      var sample = k === 'json' || k === 'bodyExample' || (k === 'body' && !Array.isArray(v[k]));
      o[k] = sample || k === 'id' ? v[k] : trTree(v[k]);
    });
    return o;
  }

  var D = EN ? trTree(window.ESIM_API_DOCS) : window.ESIM_API_DOCS;
  var LANGS = { curl: 'cURL', node: 'Node.js', php: 'PHP', python: 'Python' };
  var KEYS = { live: EN ? 'esk_live_YOUR_KEY' : 'esk_live_KEY_CUA_BAN', test: EN ? 'esk_test_YOUR_KEY' : 'esk_test_KEY_CUA_BAN' };
  var IDEM = '4f1c2a7e-0b9d-4e55-9c1a-2d7f3b8e6a10';
  var RATE_LABEL = { write: tr('Nhóm write · 60 lần/phút'), supplier: tr('Nhóm supplier · 30 lần/phút') };

  var state = {
    env: read('esim-docs-env', 'live'),
    lang: read('esim-docs-lang', 'curl'),
    layout: read('esim-docs-layout', 'double'),
  };
  if (!LANGS[state.lang]) state.lang = 'curl';

  function read(k, d) {
    try {
      return localStorage.getItem(k) || d;
    } catch (e) {
      return d;
    }
  }
  function save(k, v) {
    try {
      localStorage.setItem(k, v);
    } catch (e) {}
  }

  var $ = function (id) {
    return document.getElementById(id);
  };

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function strip(html) {
    var d = document.createElement('div');
    d.innerHTML = html || '';
    return (d.textContent || '').replace(/\s+/g, ' ').trim();
  }
  function fold(s) {
    return String(s)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd');
  }

  // ------------------------------------------------------------ to mã nguồn

  var RE_JSON = /("(?:\\.|[^"\\])*")(\s*:)?|(-?\b\d+(?:\.\d+)?\b)|\b(true|false|null)\b/g;
  var RE_CODE = new RegExp(
    [
      '(\\/\\/[^\\n]*|#[^\\n]*)',
      '("(?:\\\\.|[^"\\\\\\n])*"|\'(?:\\\\.|[^\'\\\\\\n])*\'|`(?:\\\\.|[^`\\\\])*`)',
      '\\b(\\d+(?:\\.\\d+)?)\\b',
      '\\b(true|false|null|True|False|None)\\b',
      '\\b(const|let|await|async|function|return|if|else|elseif|throw|try|catch|switch|case|break|import|from|def|new|require|foreach|as|echo|exit|elif|for|in|not|or|and)\\b',
    ].join('|'),
    'g',
  );

  function highlight(text, kind) {
    if (kind === 'raw') return esc(text);
    var re = kind === 'json' ? RE_JSON : RE_CODE;
    re.lastIndex = 0;
    var out = '';
    var last = 0;
    var m;
    while ((m = re.exec(text))) {
      if (m[0] === '') {
        re.lastIndex++;
        continue;
      }
      out += esc(text.slice(last, m.index));
      if (kind === 'json') {
        if (m[1]) out += m[2] ? '<span class="t-key">' + esc(m[1]) + '</span>' + esc(m[2]) : '<span class="t-str">' + esc(m[1]) + '</span>';
        else if (m[3]) out += '<span class="t-num">' + esc(m[3]) + '</span>';
        else out += '<span class="t-lit">' + esc(m[4]) + '</span>';
      } else {
        if (m[1]) out += '<span class="t-com">' + esc(m[1]) + '</span>';
        else if (m[2]) out += '<span class="t-str">' + esc(m[2]) + '</span>';
        else if (m[3]) out += '<span class="t-num">' + esc(m[3]) + '</span>';
        else if (m[4]) out += '<span class="t-lit">' + esc(m[4]) + '</span>';
        else out += '<span class="t-kw">' + esc(m[5]) + '</span>';
      }
      last = re.lastIndex;
    }
    return out + esc(text.slice(last));
  }

  // ------------------------------------------------------------ chuyển JSON sang literal từng ngôn ngữ

  var IDENT = /^[A-Za-z_$][A-Za-z0-9_$]*$/;

  function literal(v, lang, ind) {
    ind = ind || '';
    var pad = lang === 'php' || lang === 'python' ? '    ' : '  ';
    var next = ind + pad;
    if (v === null) return lang === 'python' ? 'None' : 'null';
    if (typeof v === 'boolean') return lang === 'python' ? (v ? 'True' : 'False') : String(v);
    if (typeof v === 'number') return String(v);
    if (typeof v === 'string') {
      if (lang === 'python') return JSON.stringify(v);
      return "'" + v.replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
    }
    if (Array.isArray(v)) {
      if (!v.length) return '[]';
      var simple = v.every(function (x) {
        return x === null || typeof x !== 'object';
      });
      if (simple) {
        return '[' + v.map(function (x) {
          return literal(x, lang, next);
        }).join(', ') + ']';
      }
      return '[\n' + v.map(function (x) {
        return next + literal(x, lang, next);
      }).join(',\n') + (lang === 'json' ? '' : ',') + '\n' + ind + ']';
    }
    var keys = Object.keys(v);
    if (!keys.length) return lang === 'php' ? '[]' : '{}';
    var open = lang === 'php' ? '[' : '{';
    var close = lang === 'php' ? ']' : '}';
    var rows = keys.map(function (k) {
      var key;
      if (lang === 'php') key = "'" + k + "' => ";
      else if (lang === 'python') key = JSON.stringify(k) + ': ';
      else key = (IDENT.test(k) ? k : "'" + k + "'") + ': ';
      return next + key + literal(v[k], lang, next);
    });
    return open + '\n' + rows.join(',\n') + ',\n' + ind + close;
  }

  // ------------------------------------------------------------ code mẫu cho một lệnh

  function samplePath(ep) {
    var p = ep.path;
    (ep.pathParams || []).forEach(function (pp) {
      p = p.replace('{' + pp[0] + '}', pp[3]);
    });
    return p;
  }

  function requestCode(ep, lang, env) {
    var key = ep.sandbox ? KEYS.test : KEYS[env];
    var url = D.base + samplePath(ep) + (ep.sampleQuery || '');
    var body = ep.bodyExample;
    var m = ep.method;
    var L = [];

    if (lang === 'curl') {
      L.push('curl ' + (m === 'GET' ? '' : '-X ' + m + ' ') + "'" + url + "'");
      L.push("  -H 'Authorization: Bearer " + key + "'");
      if (body) L.push("  -H 'Content-Type: application/json'");
      if (ep.idem) L.push("  -H 'Idempotency-Key: " + IDEM + "'");
      if (body) L.push("  -d '" + JSON.stringify(body, null, 2).replace(/\n/g, '\n  ') + "'");
      if (ep.binary) L.push('  -o qr.png');
      return L.join(' \\\n');
    }

    if (lang === 'node') {
      L.push("const res = await fetch('" + url + "', {");
      if (m !== 'GET') L.push("  method: '" + m + "',");
      L.push('  headers: {');
      L.push('    Authorization: `Bearer ${process.env.ESIM_API_KEY}`, // ' + key);
      if (body) L.push("    'Content-Type': 'application/json',");
      if (ep.idem) L.push("    'Idempotency-Key': '" + IDEM + "', " + tr('// tạo mới cho mỗi đơn, lưu cùng đơn'));
      L.push('  },');
      if (body) L.push('  body: JSON.stringify(' + literal(body, 'node', '  ') + '),');
      L.push('});');
      if (ep.binary) {
        L.push('const png = Buffer.from(await res.arrayBuffer());');
      } else {
        L.push('const data = await res.json();');
        L.push('if (!res.ok) throw new Error(`${data.error.code}: ${data.error.message}`);');
      }
      return L.join('\n');
    }

    if (lang === 'php') {
      L.push('<?php');
      L.push("$ch = curl_init('" + url + "');");
      L.push('curl_setopt_array($ch, [');
      if (m !== 'GET') L.push("    CURLOPT_CUSTOMREQUEST => '" + m + "',");
      L.push('    CURLOPT_RETURNTRANSFER => true,');
      L.push('    CURLOPT_HTTPHEADER => [');
      L.push("        'Authorization: Bearer ' . getenv('ESIM_API_KEY'), // " + key);
      if (body) L.push("        'Content-Type: application/json',");
      if (ep.idem) L.push("        'Idempotency-Key: " + IDEM + "',");
      L.push('    ],');
      if (body) L.push('    CURLOPT_POSTFIELDS => json_encode(' + literal(body, 'php', '    ') + '),');
      L.push(']);');
      if (ep.binary) {
        L.push("file_put_contents('qr.png', curl_exec($ch));");
      } else {
        L.push('$data = json_decode(curl_exec($ch), true);');
        L.push('$status = curl_getinfo($ch, CURLINFO_HTTP_CODE);');
      }
      return L.join('\n');
    }

    // python
    L.push('import os, requests');
    L.push('');
    L.push('r = requests.' + m.toLowerCase() + '(');
    L.push('    "' + url + '",');
    L.push('    headers={');
    L.push('        "Authorization": f"Bearer {os.environ[\'ESIM_API_KEY\']}",  # ' + key);
    if (ep.idem) L.push('        "Idempotency-Key": "' + IDEM + '",');
    L.push('    },');
    if (body) L.push('    json=' + literal(body, 'python', '    ') + ',');
    L.push('    timeout=60,');
    L.push(')');
    if (ep.binary) L.push('open("qr.png", "wb").write(r.content)');
    else L.push('data = r.json()');
    return L.join('\n');
  }

  function sampleJson(v) {
    var s = JSON.stringify(v, null, 2);
    return EN ? s.replace('… tới 365 ngày', '… up to 365 days') : s;
  }

  // ------------------------------------------------------------ khối code ở cột phải

  var blocks = []; // { el, get(lang, env) -> { text, kind, langs } }

  function copyIcon() {
    return '<svg viewBox="0 0 24 24" width="15" height="15"><rect x="8" y="8" width="12" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M16 8V6a2 2 0 00-2-2H6a2 2 0 00-2 2v8a2 2 0 002 2h2" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>';
  }
  function wrapIcon() {
    return '<svg viewBox="0 0 24 24" width="15" height="15"><path d="M4 6h16M4 12h13a3 3 0 010 6h-4m0 0l2-2m-2 2l2 2M4 18h5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  }

  /** Một khối code. `get` trả { text, kind, langs } theo ngôn ngữ / môi trường đang chọn. */
  function codeBlock(get, opts) {
    opts = opts || {};
    var id = blocks.length;
    blocks.push({ get: get, label: opts.label });
    return '<div class="ex-block" data-block="' + id + '"><div class="ex-bar"></div><pre class="ex-code"><code></code></pre><div class="more"><button type="button">' + tr('Xem thêm') + '</button></div></div>';
  }

  function paintBlock(el) {
    var b = blocks[+el.getAttribute('data-block')];
    var r = b.get(state.lang, state.env);
    var bar = el.querySelector('.ex-bar');
    var head = '';
    if (r.langs && r.langs.length > 1) {
      head = r.langs
        .map(function (l) {
          return '<button type="button" class="ex-tab' + (l === r.lang ? ' on' : '') + '" data-lang="' + l + '">' + LANGS[l] + '</button>';
        })
        .join('');
    } else {
      head = '<span class="ex-label">' + esc(r.label || b.label || (r.lang ? LANGS[r.lang] : r.kind)) + '</span>';
    }
    bar.innerHTML =
      head +
      '<span class="grow"></span>' +
      '<button type="button" class="ex-btn wrap-btn' + (el.classList.contains('wrap') ? ' on' : '') + '" title="' + tr('Xuống dòng') + '">' + wrapIcon() + '</button>' +
      '<button type="button" class="ex-btn copy-btn" title="' + tr('Chép') + '">' + copyIcon() + '</button>';
    el._text = r.text;
    el.querySelector('code').innerHTML = highlight(r.text, r.kind);
    var lines = r.text.split('\n').length;
    if (!el._expanded && lines > 16) el.classList.add('clamp');
    else el.classList.remove('clamp');
  }

  function fromMap(map) {
    // Khối có code riêng cho từng ngôn ngữ (data.js: code: { curl, node, … }).
    return function (lang, env) {
      var langs = Object.keys(map);
      var l = map[lang] ? lang : map.curl ? 'curl' : langs[0];
      var text = map[l].replace(/\{\{KEY\}\}/g, KEYS[env]).replace(/\{\{TESTKEY\}\}/g, KEYS.test);
      return { text: text, kind: 'code', lang: l, langs: langs };
    };
  }

  function rightBlock(r) {
    var html = '<div class="ex-title"><span>' + esc(r.title) + '</span></div>';
    if (r.code) html += codeBlock(fromMap(r.code));
    else if (r.json !== undefined)
      html += codeBlock(function () {
        return { text: sampleJson(r.json), kind: 'json', label: 'json' };
      });
    else
      html += codeBlock(function (lang, env) {
        return { text: r.raw.replace(/\{\{KEY\}\}/g, KEYS[env]), kind: 'raw', label: 'text' };
      });
    return html;
  }

  // ------------------------------------------------------------ bảng tham số

  function table(head, rows) {
    return '<div class="table-wrap"><table><thead><tr>' + head.map(function (h) {
      return '<th>' + h + '</th>';
    }).join('') + '</tr></thead><tbody>' + rows.join('') + '</tbody></table></div>';
  }

  function paramRows(list, withReq) {
    return list.map(function (p) {
      var req = withReq ? (p[2] ? '<span class="req">' + tr('bắt buộc') + '</span>' : '<span class="opt">' + tr('không bắt buộc') + '</span>') : '';
      var desc = withReq ? p[3] : p[2];
      return (
        '<tr><td class="param-name"><code>' + esc(p[0]) + '</code></td><td><span class="param-type">' + esc(p[1]) + '</span>' + (req ? '<br>' + req : '') + '</td><td>' + desc + '</td></tr>'
      );
    });
  }

  // ------------------------------------------------------------ một mục

  var sections = []; // { id, title, group, el, text }

  function renderEndpoint(ep, group) {
    var left = '';
    left += '<div class="ep-head"><span class="method m-' + ep.method + '">' + ep.method + '</span><h2>' + esc(ep.title) + '</h2></div>';
    left +=
      '<div class="ep-url mono"><span><span class="base">' + esc(D.base) + '</span><span class="path">' + esc(ep.path) + '</span></span>' +
      '<button type="button" class="icon-btn copy-url" title="' + tr('Chép địa chỉ') + '" data-copy="' + esc(D.base + ep.path) + '">' + copyIcon() + '</button></div>';

    var tags = [];
    if (ep.idem) tags.push('<span class="tag money">' + tr('Trừ ví') + '</span><span class="tag idem">' + tr('Nên gửi Idempotency-Key') + '</span>');
    if (ep.rate) tags.push('<span class="tag ' + ep.rate + '">' + RATE_LABEL[ep.rate] + '</span>');
    if (ep.sandbox) tags.push('<span class="tag sandbox">' + tr('Chỉ key sandbox') + '</span>');
    if (tags.length) left += '<div class="tags">' + tags.join('') + '</div>';

    left += ep.desc || '';

    var headers = [['Authorization', 'string', true, '<code>Bearer ' + '&lt;key&gt;</code>']];
    if (ep.bodyExample) headers.push(['Content-Type', 'string', true, '<code>application/json</code>']);
    if (ep.idem) headers.push(['Idempotency-Key', 'string', false, '' + tr('Chuỗi ngẫu nhiên mỗi đơn, tối đa 255 ký tự. Xem <a href="#idempotency">chống mua trùng</a>') + '']);
    left += '<div class="params-title">Header</div>' + table(['Tên', 'Kiểu', 'Mô tả'].map(tr), paramRows(headers, true));

    if (ep.pathParams) left += '<div class="params-title">' + tr('Tham số đường dẫn') + '</div>' + table(['Tên', 'Kiểu', 'Mô tả'].map(tr), paramRows(ep.pathParams.map(function (p) {
      return [p[0], p[1], true, p[2]];
    }), true));

    if (ep.query)
      left +=
        '<div class="params-title">' + tr('Tham số query') + ' <small>' + tr('đều không bắt buộc') + '</small></div>' +
        table(
          ['Tên', 'Kiểu', 'Mô tả', 'Ví dụ'].map(tr),
          ep.query.map(function (q) {
            return '<tr><td class="param-name"><code>' + esc(q[0]) + '</code></td><td><span class="param-type">' + esc(q[1]) + '</span></td><td>' + q[2] + '</td><td>' + (q[3] ? '<code>' + esc(q[3]) + '</code>' : '') + '</td></tr>';
          }),
        );

    if (ep.body) left += '<div class="params-title">Body</div>' + table(['Trường', 'Kiểu', 'Mô tả'].map(tr), paramRows(ep.body, true));

    if (ep.fields) left += '<div class="params-title">' + esc(ep.fieldsTitle || tr('Các trường trong kết quả')) + '</div>' + table(['Trường', 'Kiểu', 'Ý nghĩa'].map(tr), paramRows(ep.fields, false));

    if (ep.after) left += ep.after;

    if (ep.errors && ep.errors.length)
      left +=
        '<div class="params-title">' + tr('Lỗi hay gặp') + '</div><div class="err-list">' +
        ep.errors.map(function (c) {
          return '<a href="#err-' + c + '"><code>' + c + '</code></a>';
        }).join('') +
        '</div>';

    // cột phải
    var right = '<div class="ex-title"><span>' + tr('Ví dụ request') + '</span></div>';
    right += codeBlock(function (lang, env) {
      return { text: requestCode(ep, lang, env), kind: 'code', lang: lang, langs: Object.keys(LANGS) };
    });

    var resps = ep.responses || [];
    if (resps.length) {
      var rid = 'r-' + ep.id;
      right +=
        '<div class="ex-title"><span>' + tr('Ví dụ response') + '</span><span style="display:flex;align-items:center;gap:8px">' +
        (resps.length > 1
          ? '<select class="resp-sel" data-resp="' + rid + '">' + resps.map(function (r, i) {
              return '<option value="' + i + '">' + r.status + ' · ' + esc(r.name) + '</option>';
            }).join('') + '</select>'
          : '<span style="font-weight:500;font-size:12.5px;opacity:.85">' + esc(resps[0].name) + '</span>') +
        '<span class="status ' + (resps[0].status < 300 ? 'ok' : 'bad') + '" id="' + rid + '-st">' + resps[0].status + '</span></span></div>';
      var holder = { i: 0 };
      var html = codeBlock(function () {
        var r = resps[holder.i];
        if (r.raw) return { text: r.raw, kind: 'raw', label: 'http' };
        return { text: sampleJson(r.body), kind: 'json', label: 'json' };
      });
      right += html.replace('class="ex-block"', 'class="ex-block" id="' + rid + '"');
      respHolders[rid] = { holder: holder, list: resps };
    }

    return wrap(ep, group, left, right);
  }

  var respHolders = {};

  function renderPage(p, group, first) {
    var left = '';
    if (first) {
      left += '<h1 class="page-title">' + esc(p.heading || D.title) + '</h1><p class="page-version">' + esc(D.version) + '</p>';
    } else {
      left += '<h2>' + esc(p.heading || p.title) + '</h2>';
    }
    left += p.html;
    var right = (p.right || []).map(rightBlock).join('');
    return wrap(p, group, left, right);
  }

  function wrap(item, group, left, right) {
    return (
      '<section class="sec" id="' + item.id + '" data-group="' + (group.title ? esc(group.title) : '') + '">' +
      '<div class="doc">' + left + '</div>' +
      '<div class="examples"><div class="examples-inner">' + right + '</div></div>' +
      '</section>'
    );
  }

  // ------------------------------------------------------------ mục lục

  function chev() {
    return '<svg class="chev" viewBox="0 0 24 24" width="12" height="12"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';
  }
  function folderIcon() {
    return '<svg class="ico" viewBox="0 0 24 24" width="16" height="16"><path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V7z" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>';
  }

  function sideLink(item, q) {
    var label = esc(item.title);
    if (q) label = mark(item.title, q);
    var m = item.kind === 'endpoint' ? '<span class="m m-' + item.method + '">' + (item.method === 'DELETE' ? 'DEL' : item.method) + '</span>' : '';
    return '<a class="side-link" href="#' + item.id + '" data-id="' + item.id + '">' + m + '<span>' + label + '</span></a>';
  }

  function mark(text, q) {
    var f = fold(text);
    var i = f.indexOf(q);
    if (i < 0) return esc(text);
    return esc(text.slice(0, i)) + '<mark>' + esc(text.slice(i, i + q.length)) + '</mark>' + esc(text.slice(i + q.length));
  }

  var openFolders = {};

  function renderSidebar(q) {
    var html = '<span class="side-title">' + tr('API đối tác esim.vn') + '</span>';
    var any = false;
    D.groups.forEach(function (g) {
      var items = g.items.filter(function (it) {
        return !q || matches(it, q);
      });
      if (!items.length) return;
      any = true;
      if (!g.title) {
        html += items.map(function (it) {
          return sideLink(it, q);
        }).join('');
        return;
      }
      var open = q || openFolders[g.id];
      html +=
        '<div class="folder' + (open ? ' open' : '') + '" data-folder="' + g.id + '">' +
        '<button type="button" class="folder-head">' + chev() + folderIcon() + '<span>' + esc(g.title) + '</span></button>' +
        '<div class="folder-items">' + items.map(function (it) {
          return sideLink(it, q);
        }).join('') + '</div></div>';
    });
    if (!any) html += '<div class="side-empty">' + tr('Không có mục nào khớp.') + '</div>';
    $('sidebar').innerHTML = html;
    markActive(activeId, false);
  }

  var searchIndex = {};
  function matches(it, q) {
    return searchIndex[it.id].indexOf(q) >= 0;
  }

  // ------------------------------------------------------------ dựng trang

  function build() {
    var html = '';
    var first = true;
    D.groups.forEach(function (g) {
      g.items.forEach(function (it) {
        html += it.kind === 'endpoint' ? renderEndpoint(it, g) : renderPage(it, g, first);
        first = false;
      });
    });
    html += '<div class="footer">esim.vn · ' + tr('Cần hỗ trợ tích hợp, nhắn esim.vn qua mục Hỗ trợ trong Cổng đối tác và gửi kèm <code>requestId</code> nếu có.') + '</div>';
    $('content').innerHTML = html;

    D.groups.forEach(function (g) {
      g.items.forEach(function (it) {
        var el = document.getElementById(it.id);
        sections.push({ id: it.id, el: el, group: g.id });
        searchIndex[it.id] = fold([it.title, it.path || '', it.method || '', g.title || '', el.querySelector('.doc').textContent].join(' '));
      });
    });

    paintAll();
  }

  function paintAll() {
    var list = document.querySelectorAll('[data-block]');
    for (var i = 0; i < list.length; i++) paintBlock(list[i]);
  }

  /** Đổi ngôn ngữ / môi trường mà không làm trang nhảy. */
  function repaintKeepingPlace() {
    var anchor = currentSection();
    var before = anchor ? anchor.el.getBoundingClientRect().top : 0;
    paintAll();
    if (anchor) window.scrollBy(0, anchor.el.getBoundingClientRect().top - before);
  }

  // ------------------------------------------------------------ theo dõi vị trí cuộn

  var activeId = null;

  function topOffset() {
    return parseInt(getComputedStyle(document.documentElement).getPropertyValue('--top-h'), 10) || 104;
  }

  function currentSection() {
    var limit = topOffset() + 60;
    var cur = sections[0];
    for (var i = 0; i < sections.length; i++) {
      if (sections[i].el.getBoundingClientRect().top <= limit) cur = sections[i];
      else break;
    }
    return cur;
  }

  function markActive(id, scrollSide) {
    activeId = id;
    var links = document.querySelectorAll('.side-link');
    var hit = null;
    for (var i = 0; i < links.length; i++) {
      var on = links[i].getAttribute('data-id') === id;
      links[i].classList.toggle('active', on);
      if (on) hit = links[i];
    }
    // Mục nằm trong thư mục đang đóng: mở thư mục đó.
    var folder = hit && hit.closest('.folder');
    if (folder && !folder.classList.contains('open')) {
      folder.classList.add('open');
      openFolders[folder.getAttribute('data-folder')] = true;
    }
    if (hit && scrollSide) {
      var side = $('sidebar');
      var r = hit.getBoundingClientRect();
      var s = side.getBoundingClientRect();
      if (r.top < s.top + 20 || r.bottom > s.bottom - 20) side.scrollTop += r.top - s.top - s.height / 3;
    }
  }

  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      ticking = false;
      var cur = currentSection();
      if (cur && cur.id !== activeId) {
        markActive(cur.id, true);
        if (history.replaceState) history.replaceState(null, '', '#' + cur.id);
      }
    });
  }

  // ------------------------------------------------------------ Postman

  function postmanCollection() {
    function strip2(h) {
      return strip(h);
    }
    function request(ep) {
      var segs = ep.path.replace(/^\//, '').split('/').map(function (s) {
        return s.replace(/^\{(.+)\}$/, ':$1');
      });
      var url = {
        raw: '{{baseUrl}}/' + segs.join('/'),
        host: ['{{baseUrl}}'],
        path: segs,
      };
      if (ep.pathParams)
        url.variable = ep.pathParams.map(function (p) {
          return { key: p[0], value: p[3], description: strip2(p[2]) };
        });
      if (ep.query) {
        var sample = {};
        (ep.sampleQuery || '').replace(/^\?/, '').split('&').forEach(function (kv) {
          if (kv) sample[kv.split('=')[0]] = kv.split('=')[1];
        });
        url.query = ep.query.map(function (q) {
          var on = Object.prototype.hasOwnProperty.call(sample, q[0]);
          return { key: q[0], value: on ? sample[q[0]] : q[3] || '', description: strip2(q[2]), disabled: !on };
        });
        var enabled = url.query.filter(function (q) {
          return !q.disabled;
        });
        if (enabled.length)
          url.raw += '?' + enabled.map(function (q) {
            return q.key + '=' + q.value;
          }).join('&');
      }
      var header = [];
      if (ep.bodyExample) header.push({ key: 'Content-Type', value: 'application/json' });
      if (ep.idem) header.push({ key: 'Idempotency-Key', value: '{{$guid}}', description: tr('Mỗi đơn mới một key') });
      var req = { method: ep.method, header: header, url: url, description: strip2(ep.desc) };
      if (ep.bodyExample) req.body = { mode: 'raw', raw: JSON.stringify(ep.bodyExample, null, 2), options: { raw: { language: 'json' } } };
      return req;
    }
    var folders = [];
    D.groups.forEach(function (g) {
      var eps = g.items.filter(function (it) {
        return it.kind === 'endpoint';
      });
      if (!eps.length) return;
      folders.push({
        name: g.title,
        item: eps.map(function (ep) {
          var req = request(ep);
          return {
            name: ep.title,
            request: req,
            response: (ep.responses || [])
              .filter(function (r) {
                return r.body !== undefined;
              })
              .map(function (r) {
                return {
                  name: r.status + ' ' + r.name,
                  originalRequest: req,
                  code: r.status,
                  _postman_previewlanguage: 'json',
                  header: [{ key: 'Content-Type', value: 'application/json' }],
                  body: sampleJson(r.body),
                };
              }),
          };
        }),
      });
    });
    return {
      info: {
        name: tr('esim.vn — API đối tác'),
        description: tr('Bộ lệnh API đối tác esim.vn. Điền biến apiKey (esk_test_… để thử sandbox). Tài liệu:') + ' https://docs.esim.vn' + (EN ? '/en' : ''),
        schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
      },
      auth: { type: 'bearer', bearer: [{ key: 'token', value: '{{apiKey}}', type: 'string' }] },
      variable: [
        { key: 'baseUrl', value: D.base },
        { key: 'apiKey', value: KEYS[state.env] },
      ],
      item: folders,
    };
  }

  function download(name, text) {
    var blob = new Blob([text], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 1000);
  }

  // ------------------------------------------------------------ tiện ích

  var toastTimer;
  function toast(msg) {
    var t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      t.classList.remove('show');
    }, 1600);
  }

  function copy(text) {
    function done() {
      toast(tr('Đã chép'));
    }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(done, fallback);
    } else fallback();
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        done();
      } catch (e) {}
      ta.remove();
    }
  }

  // ------------------------------------------------------------ sự kiện

  function setLang(l) {
    if (!LANGS[l] || l === state.lang) return;
    state.lang = l;
    save('esim-docs-lang', l);
    $('langSel').value = l;
    repaintKeepingPlace();
  }

  function init() {
    $('envSel').value = state.env;
    $('langSel').value = state.lang;
    $('layoutSel').value = state.layout;
    $('baseUrl').textContent = D.base;

    build();
    renderSidebar('');
    var hash = decodeURIComponent(location.hash.slice(1));
    if (hash && document.getElementById(hash)) {
      setTimeout(function () {
        document.getElementById(hash).scrollIntoView();
        markActive(currentSection().id, true);
      }, 0);
    } else markActive(sections[0].id, false);

    window.addEventListener('scroll', onScroll, { passive: true });

    $('envSel').addEventListener('change', function () {
      state.env = this.value;
      save('esim-docs-env', state.env);
      repaintKeepingPlace();
      toast(state.env === 'live' ? tr('Mã mẫu dùng key chính thức') : tr('Mã mẫu dùng key sandbox'));
    });
    $('langSel').addEventListener('change', function () {
      setLang(this.value);
    });
    $('layoutSel').addEventListener('change', function () {
      state.layout = this.value;
      save('esim-docs-layout', state.layout);
      var anchor = currentSection();
      document.documentElement.classList.toggle('single', state.layout === 'single');
      if (anchor) anchor.el.scrollIntoView();
    });
    var links = document.querySelectorAll('.lang-switch a');
    for (var i = 0; i < links.length; i++)
      links[i].addEventListener('click', function () {
        // Giữ đúng mục đang đọc khi đổi ngôn ngữ.
        this.hash = activeId || '';
      });
    $('themeBtn').addEventListener('click', function () {
      var dark = document.documentElement.classList.toggle('dark');
      save('esim-docs-theme', dark ? 'dark' : 'light');
    });
    $('postmanBtn').addEventListener('click', function () {
      download('esim-vn-partner-api.postman_collection.json', JSON.stringify(postmanCollection(), null, 2));
      toast(tr('Đã tải bộ lệnh Postman'));
    });

    // Tìm kiếm
    var search = $('search');
    search.addEventListener('input', function () {
      renderSidebar(fold(this.value.trim()));
    });
    search.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        var first = document.querySelector('.side-link');
        if (first) {
          location.hash = first.getAttribute('href');
          closeNav();
        }
      } else if (e.key === 'Escape') {
        this.value = '';
        renderSidebar('');
        this.blur();
      }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === '/' && document.activeElement !== search && !/input|textarea|select/i.test(document.activeElement.tagName)) {
        e.preventDefault();
        search.focus();
      }
    });

    // Mục lục
    $('sidebar').addEventListener('click', function (e) {
      var head = e.target.closest('.folder-head');
      if (head) {
        var f = head.parentNode;
        var open = !f.classList.contains('open');
        f.classList.toggle('open', open);
        openFolders[f.getAttribute('data-folder')] = open;
        return;
      }
      if (e.target.closest('.side-link')) closeNav();
    });
    $('menuBtn').addEventListener('click', function () {
      document.body.classList.toggle('nav-open');
    });
    $('backdrop').addEventListener('click', closeNav);

    // Khối code: tab ngôn ngữ, chép, xuống dòng, xem thêm, chọn response
    $('content').addEventListener('click', function (e) {
      var t = e.target;
      var tab = t.closest('.ex-tab');
      if (tab) return setLang(tab.getAttribute('data-lang'));
      var block = t.closest('.ex-block');
      if (t.closest('.copy-btn') && block) return copy(block._text);
      if (t.closest('.wrap-btn') && block) {
        block.classList.toggle('wrap');
        t.closest('.wrap-btn').classList.toggle('on');
        return;
      }
      if (t.closest('.more') && block) {
        block._expanded = true;
        block.classList.remove('clamp');
        return;
      }
      var cu = t.closest('.copy-url');
      if (cu) return copy(cu.getAttribute('data-copy'));
    });
    $('content').addEventListener('change', function (e) {
      var sel = e.target.closest('.resp-sel');
      if (!sel) return;
      var rid = sel.getAttribute('data-resp');
      var h = respHolders[rid];
      h.holder.i = +sel.value;
      var st = $(rid + '-st');
      var code = h.list[h.holder.i].status;
      st.textContent = code;
      st.className = 'status ' + (code < 300 ? 'ok' : 'bad');
      var el = $(rid);
      el._expanded = false;
      paintBlock(el);
    });
  }

  function closeNav() {
    document.body.classList.remove('nav-open');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
