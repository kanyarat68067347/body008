/* ==========================================================
   Body Scent — script.js (ใช้ร่วมกันทุกหน้า)
   - product.html : โหลดสินค้า + กรองตาม mood
   - order.html   : เติมฟอร์มจาก URL parameter + ส่งออเดอร์
   - admin.html   : แสดงออเดอร์จาก Google Sheet (CSV)
   สคริปต์ตรวจจากองค์ประกอบ id ในหน้า จึงทำงานเฉพาะหน้าที่เกี่ยวข้อง
   ========================================================== */

(function () {
  "use strict";

  /* ---------- ค่าคงที่ ---------- */
  var PRODUCTS_URL = "products.json";

  var ORDER_ENDPOINT =
    "https://script.google.com/macros/s/AKfycbwY0AJfmnsUuzXi8vPA3SY2ve70bE6kpebP2O1Ezlyjb7qQ5mq4J-3XpaKL-WxShbieYQ/exec";

  var ORDERS_CSV_URL =
    "https://docs.google.com/spreadsheets/d/e/2PACX-1vTJtPsXTzaapDMeBd0ynf0d00Dh5Sly7L9Zp7H3Yc17ZGZVvyXYgV-CqGigZhTqmwqTwOT6Wdo_F-Yh/pub?gid=0&single=true&output=csv";

  var MOODS = [
    { key: "all", label: "ทั้งหมด" },
    { key: "fresh", label: "Fresh" },
    { key: "sweet", label: "Sweet" },
    { key: "confident", label: "Confident" },
    { key: "romance", label: "Romance" }
  ];

  /* ---------- helper ---------- */
  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function getParam(name) {
    return new URLSearchParams(window.location.search).get(name);
  }

  function formatPrice(value) {
    var n = Number(String(value).replace(/,/g, ""));
    return isNaN(n) ? String(value) : n.toLocaleString("th-TH");
  }

  function moodLabel(key) {
    for (var i = 0; i < MOODS.length; i++) {
      if (MOODS[i].key === key) return MOODS[i].label;
    }
    return key;
  }

  /* ==========================================================
     1) หน้า product.html
     ========================================================== */
  function initProductPage() {
    var filterBar = document.getElementById("filter-bar");
    var list = document.getElementById("product-list");
    if (!filterBar || !list) return;

    var products = [];
    var currentMood = "all";

    function buildFilterBar() {
      filterBar.textContent = "";
      MOODS.forEach(function (m) {
        var btn = el("button", "filter-btn", m.label);
        btn.type = "button";
        btn.setAttribute("data-mood", m.key);
        btn.addEventListener("click", function () {
          setMood(m.key);
        });
        filterBar.appendChild(btn);
      });
    }

    function setMood(mood) {
      currentMood = mood;
      var buttons = filterBar.querySelectorAll(".filter-btn");
      for (var i = 0; i < buttons.length; i++) {
        buttons[i].classList.toggle(
          "is-active",
          buttons[i].getAttribute("data-mood") === mood
        );
      }
      render();
    }

    function buildOrderUrl(p) {
      var itemName = p.name + (p.size ? " " + p.size : "");
      var params = new URLSearchParams();
      params.set("item", itemName);
      params.set("price", p.price);
      return "order.html?" + params.toString();
    }

    function buildCard(p) {
      var card = el("article", "product-card mood-" + p.mood);

      var imgWrap = el("div", "product-card__image");
      var img = document.createElement("img");
      img.src = p.image;
      img.alt = p.name;
      img.loading = "lazy";
      imgWrap.appendChild(img);

      var body = el("div", "product-card__body");

      var moodRow = el("div", "product-card__mood");
      moodRow.appendChild(el("span", "mood-dot"));
      moodRow.appendChild(document.createTextNode(moodLabel(p.mood)));

      var name = el("h3", "product-card__name", p.name);
      name.appendChild(el("span", "mood-underline"));

      body.appendChild(moodRow);
      body.appendChild(name);

      if (p.size) {
        body.appendChild(el("div", "product-card__meta", p.size));
      }

      var footer = el("div", "product-card__footer");
      var price = el("span", "price", formatPrice(p.price));
      price.appendChild(el("small", null, "บาท"));

      var buy = el("a", "btn btn--small", "สั่งซื้อ");
      buy.href = buildOrderUrl(p);

      footer.appendChild(price);
      footer.appendChild(buy);
      body.appendChild(footer);

      card.appendChild(imgWrap);
      card.appendChild(body);
      return card;
    }

    function render() {
      list.textContent = "";
      var shown = products.filter(function (p) {
        return currentMood === "all" || p.mood === currentMood;
      });

      if (shown.length === 0) {
        list.appendChild(el("p", "text-center", "ไม่พบสินค้าในหมวดนี้"));
        return;
      }
      shown.forEach(function (p) {
        list.appendChild(buildCard(p));
      });
    }

    buildFilterBar();

    fetch(PRODUCTS_URL)
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .then(function (data) {
        products = data;
        var qMood = (getParam("mood") || "").toLowerCase();
        var valid = MOODS.some(function (m) {
          return m.key === qMood;
        });
        setMood(valid ? qMood : "all");
      })
      .catch(function (error) {
        console.error(error);
        list.textContent = "";
        list.appendChild(
          el("p", "text-center", "ไม่สามารถโหลดรายการสินค้าได้ กรุณาลองใหม่อีกครั้ง")
        );
      });
  }

  /* ==========================================================
     2) หน้า order.html
     ========================================================== */
  function initOrderPage() {
    var form = document.getElementById("orderForm");
    if (!form) return;

    /* เติม items และ total อัตโนมัติจาก URL parameter */
    var itemsInput = document.getElementById("items");
    var totalInput = document.getElementById("total");
    var item = getParam("item");
    var price = getParam("price");

    if (itemsInput && item !== null) itemsInput.value = item;
    if (totalInput && price !== null) totalInput.value = price;

    /* ส่งออเดอร์ */
    form.addEventListener("submit", function (e) {
      e.preventDefault();

      function val(id) {
        var node = document.getElementById(id);
        return node ? node.value.trim() : "";
      }

      var payload = {
        customerName: val("customerName"),
        contact: val("contact"),
        items: val("items"),
        total: val("total"),
        note: val("note")
      };

      if (!payload.customerName || !payload.contact) {
        alert("กรุณากรอกชื่อและช่องทางติดต่อ");
        return;
      }

      var submitBtn = form.querySelector('[type="submit"]');
      if (submitBtn) submitBtn.disabled = true;

      fetch(ORDER_ENDPOINT, {
        method: "POST",
        body: JSON.stringify(payload)
      })
        .then(() => {
          window.location.href = "thankyou.html";
        })
        .catch((error) => {
          console.error(error);
          alert("เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง");
          if (submitBtn) submitBtn.disabled = false;
        });
    });
  }

  /* ==========================================================
     3) หน้า admin.html
     ========================================================== */

  /* parse CSV เอง: รองรับ "..." , เครื่องหมาย "" ซ้อน, ขึ้นบรรทัดใหม่ในช่อง */
  function parseCSV(text) {
    if (text.charCodeAt(0) === 0xfeff) text = text.slice(1); // ตัด BOM

    var rows = [];
    var row = [];
    var field = "";
    var inQuotes = false;

    for (var i = 0; i < text.length; i++) {
      var c = text[i];

      if (inQuotes) {
        if (c === '"') {
          if (text[i + 1] === '"') {
            field += '"';
            i++;
          } else {
            inQuotes = false;
          }
        } else {
          field += c;
        }
      } else if (c === '"') {
        inQuotes = true;
      } else if (c === ",") {
        row.push(field);
        field = "";
      } else if (c === "\n" || c === "\r") {
        if (c === "\r" && text[i + 1] === "\n") i++;
        row.push(field);
        rows.push(row);
        row = [];
        field = "";
      } else {
        field += c;
      }
    }

    if (field !== "" || row.length > 0) {
      row.push(field);
      rows.push(row);
    }

    // ตัดแถวว่างทั้งแถว
    return rows.filter(function (r) {
      return r.some(function (cell) {
        return cell.trim() !== "";
      });
    });
  }

  function initAdminPage() {
    var tbody = document.querySelector("#ordersTable tbody");
    if (!tbody) return;

    function showMessage(message) {
      tbody.textContent = "";
      var tr = document.createElement("tr");
      var td = el("td", "text-center", message);
      td.colSpan = 6;
      tr.appendChild(td);
      tbody.appendChild(tr);
    }

    showMessage("กำลังโหลดข้อมูล...");

    fetch(ORDERS_CSV_URL, { cache: "no-store" })
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.text();
      })
      .then(function (text) {
        var rows = parseCSV(text);
        rows.shift(); // ตัดแถวหัวตาราง

        if (rows.length === 0) {
          showMessage("ยังไม่มีรายการสั่งซื้อ");
          return;
        }

        // ล่าสุดขึ้นก่อน (ชีตเพิ่มแถวใหม่ต่อท้ายเสมอ)
        rows.reverse();

        tbody.textContent = "";
        rows.forEach(function (r) {
          var tr = document.createElement("tr");
          // คอลัมน์: วันเวลา, ชื่อลูกค้า, เบอร์โทร/Line, รายการสินค้า, จำนวนเงินรวม, หมายเหตุ
          for (var i = 0; i < 6; i++) {
            var value = r[i] !== undefined ? r[i] : "";
            if (i === 4 && value !== "") value = formatPrice(value);
            tr.appendChild(el("td", null, value));
          }
          tbody.appendChild(tr);
        });
      })
      .catch(function (error) {
        console.error(error);
        showMessage("ไม่สามารถโหลดข้อมูลได้ กรุณาลองใหม่อีกครั้ง");
      });
  }

  /* ---------- เริ่มทำงาน ---------- */
  function init() {
    initProductPage();
    initOrderPage();
    initAdminPage();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
