/* The courier's page. No libraries and no build step: it has to be small and
   run on an old phone. What it draws is the last list from the shop with the
   taps that have not been sent yet laid over it. */
;(function () {
  "use strict"

  var COPY = {
    uz: {
      money: "so'm",
      stops: function (n) {
        return n + " ta manzil"
      },
      toTake: function (sum) {
        return "jami " + sum + " olasiz"
      },
      order: "Buyurtma",
      up: "Yuqoriga",
      down: "Pastga",
      call: "Qo'ng'iroq",
      map: "Xarita",
      google: "Google xaritada ochish",
      cash: "Naqd oling",
      bonus: function (sum) {
        return "Keshbek bilan to'langan: " + sum
      },
      monthly: function (months, sum) {
        return (
          "Mijoz muddatli to'lamoqchi: " +
          months +
          " oy × " +
          sum +
          ". Pul olishdan oldin do'kon bilan gaplashing."
        )
      },
      free: "Pul olmaysiz",
      delivered: function (sum) {
        return "Topshirdim, " + sum + " oldim"
      },
      deliveredFree: "Topshirdim",
      sure: function (sum) {
        return sum + " qo'lingizdami?"
      },
      sureFree: "Buyurtma mijoz qo'lidami?",
      yes: "Ha, oldim",
      yesFree: "Ha, topshirdim",
      back: "Orqaga",
      failed: "Topshirilmadi",
      why: "Nima bo'ldi?",
      reasons: {
        no_answer: "Telefonni ko'tarmadi",
        refused: "Olmadi",
        wrong_address: "Manzil noto'g'ri",
        tomorrow: "Ertaga olib keling, dedi",
      },
      told: "Do'kon biladi. Buyurtma hozircha sizda qoladi.",
      undo: "Qaytarish",
      done: "Bugun topshirildi",
      held: "Sizdagi naqd pul",
      heldHint: "Do'konga topshirasiz",
      empty: "Hozir buyurtma yo'q",
      emptyHint: "Do'kon sizga buyurtma bersa, shu yerda chiqadi.",
      waiting: function (n) {
        return (
          n +
          " ta belgi hali yuborilmadi. Internet chiqqanda o'zi ketadi, sahifani yopmang."
        )
      },
      gone: "Bu havola ishlamaydi",
      goneHint: "Do'kondan yangi havola so'rang.",
      unsent: "Bular do'konga yetib bormadi, o'zingiz ayting:",
      late: function (n) {
        return (
          "№" +
          n +
          ": do'kon bu buyurtmani sizdan olgan ekan. Pul olganingizni do'konga aytdik, ularga qo'ng'iroq qiling."
        )
      },
      changed: function (n) {
        return "№" + n + ": do'kon bu buyurtmani o'zgartirgan. Belgi yozilmadi."
      },
      too_late: function (n) {
        return "№" + n + ": endi qaytarib bo'lmaydi. Do'konga ayting."
      },
      ok: "Tushunarli",
      noNetwork: "Hozir ochilmadi",
      noNetworkHint: "Internet chiqqanda sahifa o'zi ochiladi.",
    },
    ru: {
      money: "сум",
      stops: function (n) {
        var ten = n % 10
        var hundred = n % 100
        return (
          n +
          (ten === 1 && hundred !== 11
            ? " адрес"
            : ten > 1 && ten < 5 && (hundred < 12 || hundred > 14)
              ? " адреса"
              : " адресов")
        )
      },
      toTake: function (sum) {
        return "взять " + sum
      },
      order: "Заказ",
      up: "Выше",
      down: "Ниже",
      call: "Позвонить",
      map: "Карта",
      google: "Открыть в Google Картах",
      cash: "Возьмите наличными",
      bonus: function (sum) {
        return "Оплачено кэшбэком: " + sum
      },
      monthly: function (months, sum) {
        return (
          "Клиент хочет платить по месяцам: " +
          months +
          " мес. × " +
          sum +
          ". Прежде чем брать деньги, свяжитесь с магазином."
        )
      },
      free: "Деньги не берите",
      delivered: function (sum) {
        return "Доставлено, взято " + sum
      },
      deliveredFree: "Доставлено",
      sure: function (sum) {
        return sum + " у вас в руках?"
      },
      sureFree: "Заказ у клиента?",
      yes: "Да, деньги у меня",
      yesFree: "Да, доставлено",
      back: "Назад",
      failed: "Не доставлено",
      why: "Что случилось?",
      reasons: {
        no_answer: "Не отвечает",
        refused: "Клиент отказался",
        wrong_address: "Неверный адрес",
        tomorrow: "Просит привезти завтра",
      },
      told: "Магазин знает. Заказ пока остаётся у вас.",
      undo: "Отменить",
      done: "Доставлено сегодня",
      held: "Наличные у вас",
      heldHint: "Сдать в магазин",
      empty: "Сейчас заказов нет",
      emptyHint: "Когда магазин передаст вам заказ, он появится здесь.",
      waiting: function (n) {
        return (
          "Не отправлено отметок: " +
          n +
          ". Уйдут сами, когда появится сеть. Не закрывайте страницу."
        )
      },
      gone: "Эта ссылка не работает",
      goneHint: "Попросите у магазина новую.",
      unsent: "Это не дошло до магазина, сообщите сами:",
      late: function (n) {
        return (
          "№" +
          n +
          ": магазин уже забрал у вас этот заказ. Мы сообщили, что деньги взяли вы. Позвоните в магазин."
        )
      },
      changed: function (n) {
        return "№" + n + ": магазин изменил этот заказ. Отметка не записана."
      },
      too_late: function (n) {
        return "№" + n + ": отменить уже нельзя. Сообщите магазину."
      },
      ok: "Понятно",
      noNetwork: "Пока не открылось",
      noNetworkHint: "Страница откроется сама, когда появится сеть.",
    },
    en: {
      money: "so'm",
      stops: function (n) {
        return n === 1 ? "1 stop" : n + " stops"
      },
      toTake: function (sum) {
        return "take " + sum
      },
      order: "Order",
      up: "Move up",
      down: "Move down",
      call: "Call",
      map: "Open map",
      google: "Open in Google Maps",
      cash: "Take in cash",
      bonus: function (sum) {
        return "Paid with cashback: " + sum
      },
      monthly: function (months, sum) {
        return (
          "The customer wants to pay monthly: " +
          months +
          " months × " +
          sum +
          ". Talk to the shop before you take any money."
        )
      },
      free: "Take no money",
      delivered: function (sum) {
        return "Delivered, took " + sum
      },
      deliveredFree: "Delivered",
      sure: function (sum) {
        return "Do you have " + sum + " in your hand?"
      },
      sureFree: "Does the customer have the order?",
      yes: "Yes, I took it",
      yesFree: "Yes, delivered",
      back: "Back",
      failed: "Not delivered",
      why: "What happened?",
      reasons: {
        no_answer: "Didn't answer",
        refused: "Refused it",
        wrong_address: "Wrong address",
        tomorrow: "Asked for tomorrow",
      },
      told: "The shop knows. The order stays with you for now.",
      undo: "Undo",
      done: "Delivered today",
      held: "Cash you have",
      heldHint: "Bring it to the shop",
      empty: "No orders right now",
      emptyHint: "When the shop gives you an order, it shows up here.",
      waiting: function (n) {
        return (
          "Not sent yet: " +
          n +
          ". It goes by itself once there is a network. Keep this page open."
        )
      },
      gone: "This link doesn't work",
      goneHint: "Ask the shop for a new one.",
      unsent: "These didn't reach the shop, please tell them yourself:",
      late: function (n) {
        return (
          "№" +
          n +
          ": the shop had already taken this order back. We told them you have the money. Please call them."
        )
      },
      changed: function (n) {
        return "№" + n + ": the shop has changed this order. Nothing was saved."
      },
      too_late: function (n) {
        return "№" + n + ": it can't be undone any more. Please tell the shop."
      },
      ok: "Got it",
      noNetwork: "Couldn't open it yet",
      noNetworkHint: "The page opens by itself once there is a network.",
    },
  }

  var REASONS = ["no_answer", "refused", "wrong_address", "tomorrow"]
  var REFRESH_MS = 60000
  var RETRY_MS = 10000
  var TIMEOUT_MS = 15000
  /** A second tap of the same press must not land on "Yes". */
  var SETTLE_MS = 450

  var app = document.getElementById("app")
  var first = JSON.parse(document.getElementById("data").textContent)
  var STORE = "courier:" + location.pathname.split("/").pop()

  /* ── what the phone remembers ───────────────────────────────────────── */

  var memory = {}
  var isGone = false

  /** Read again before every change: the page may be open twice. */
  var read = function () {
    try {
      memory = JSON.parse(localStorage.getItem(STORE)) || memory
    } catch (_) {
      /* Kept in memory only. */
    }
    memory.queue = memory.queue || []
    memory.notices = memory.notices || []
    return memory
  }
  var write = function () {
    try {
      if (isGone && !memory.queue.length) localStorage.removeItem(STORE)
      else localStorage.setItem(STORE, JSON.stringify(memory))
    } catch (_) {
      /* Full or forbidden: the page still works while it is open. */
    }
  }

  var lang = "uz"
  var opened = null
  /** "confirm" or "reasons" under the open stop. */
  var step = null
  var stepAt = 0
  var isSending = false
  var hasFailed = false

  read()

  var pickLanguage = function () {
    var kept = null
    try {
      kept = localStorage.getItem("courier-lang")
    } catch (_) {
      /* The phone's own language, then. */
    }
    var wanted = [kept].concat(navigator.languages || [navigator.language])
    for (var i = 0; i < wanted.length; i++) {
      var code = String(wanted[i] || "")
        .slice(0, 2)
        .toLowerCase()
      if (COPY[code]) return code
    }
    return "uz"
  }

  /** A newer list from the shop. */
  var take = function (answer) {
    if (answer.status === "gone") {
      // Nobody's address stays on the phone, only what the shop never heard.
      isGone = true
      memory.page = null
      return
    }
    if (answer.status === "ok" && (!memory.at || answer.at >= memory.at)) {
      memory.page = answer.page
      memory.at = answer.at
      // How long "Undo" lasts is counted on this phone's own clock.
      memory.page.done.forEach(function (order) {
        order.undoUntil = Date.now() + order.undoMs
      })
    }
  }

  /* ── words and numbers ──────────────────────────────────────────────── */

  var escape = function (value) {
    return String(value).replace(/[&<>"']/g, function (sign) {
      return "&#" + sign.charCodeAt(0) + ";"
    })
  }
  var money = function (value) {
    return (
      String(Math.round(value)).replace(/\B(?=(\d{3})+$)/g, "\u00a0") +
      "\u00a0" +
      COPY[lang].money
    )
  }
  var newKey = function () {
    var bytes = crypto.getRandomValues(new Uint8Array(12))
    return Array.prototype.map
      .call(bytes, function (byte) {
        return ("0" + byte.toString(16)).slice(-2)
      })
      .join("")
  }

  /* ── the list with the unsent taps laid over it ─────────────────────── */

  var find = function (list, id) {
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) return list[i]
    }
    return null
  }
  var without = function (list, id) {
    return list.filter(function (item) {
      return item.id !== id
    })
  }
  var assign = function (order, extra) {
    return Object.assign({}, order, extra)
  }

  var current = function () {
    var page = memory.page
    var view = {
      name: page.name,
      shop: page.shop,
      cash: page.cash,
      stops: page.stops,
      // Kept since yesterday on a phone without a network.
      done:
        new Date(memory.at).toDateString() === new Date().toDateString()
          ? page.done
          : [],
    }

    memory.queue.forEach(function (tap) {
      if (tap.action === "arrange") {
        view.stops = view.stops.slice().sort(function (left, right) {
          var a = tap.orderIds.indexOf(left.id)
          var b = tap.orderIds.indexOf(right.id)
          return (a < 0 ? 999 : a) - (b < 0 ? 999 : b)
        })
        return
      }

      var stop = find(view.stops, tap.orderId)
      var done = find(view.done, tap.orderId)

      if (tap.kind === "delivered" && stop) {
        view.stops = without(view.stops, stop.id)
        view.done = [
          assign(stop, { isWaiting: true, undoUntil: Infinity }),
        ].concat(view.done)
        view.cash += stop.total
      } else if (tap.kind === "problem" && stop) {
        view.stops = view.stops.map(function (other) {
          return other === stop ? assign(stop, { problem: tap.reason }) : other
        })
      } else if (tap.kind === "undo" && stop) {
        view.stops = view.stops.map(function (other) {
          return other === stop ? assign(stop, { problem: null }) : other
        })
      } else if (tap.kind === "undo" && done) {
        view.cash -= done.total
        if (done.items) {
          view.done = without(view.done, done.id)
          view.stops = view.stops.concat(done)
        } else {
          // The shop's answer brings the rest of it back.
          view.done = view.done.map(function (other) {
            return other === done ? assign(done, { undoUntil: 0 }) : other
          })
        }
      }
    })

    return view
  }

  /* ── drawing ────────────────────────────────────────────────────────── */

  var button = function (act, id, label, className, extra) {
    return (
      '<button type="button" data-act="' +
      act +
      '" data-id="' +
      escape(id) +
      '" class="' +
      (className || "") +
      '" ' +
      (extra || "") +
      ">" +
      label +
      "</button>"
    )
  }
  var arrow = function (path) {
    return (
      '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' +
      path +
      '"/></svg>'
    )
  }

  var drawActions = function (stop) {
    var t = COPY[lang]
    var sum = money(stop.total)

    if (step === "confirm") {
      return (
        '<p class="ask" role="alert">' +
        (stop.total ? t.sure(sum) : t.sureFree) +
        '</p><div class="stack">' +
        button("deliver", stop.id, stop.total ? t.yes : t.yesFree, "go") +
        button("back", stop.id, t.back) +
        "</div>"
      )
    }

    if (step === "reasons") {
      return (
        '<p class="ask" role="alert">' +
        t.why +
        '</p><div class="stack">' +
        REASONS.map(function (reason) {
          return button(
            "problem",
            stop.id,
            t.reasons[reason],
            "",
            'data-reason="' + reason + '"'
          )
        }).join("") +
        button("back", stop.id, t.back, "plain") +
        "</div>"
      )
    }

    return (
      '<div class="cash"><span>' +
      (stop.total ? t.cash : t.free) +
      "</span>" +
      (stop.total ? '<span class="sum">' + sum + "</span>" : "") +
      (stop.bonusUsed
        ? '<span class="soft">' + t.bonus(money(stop.bonusUsed)) + "</span>"
        : "") +
      '</div><div class="stack">' +
      button(
        "confirm",
        stop.id,
        stop.total ? t.delivered(sum) : t.deliveredFree,
        "go"
      ) +
      (stop.problem ? "" : button("reasons", stop.id, t.failed, "plain")) +
      "</div>"
    )
  }

  var drawOpenStop = function (stop, index, count) {
    var t = COPY[lang]
    var where = encodeURIComponent(stop.address)

    return (
      '<section class="sheet stop"><div class="head"><span class="soft">' +
      t.order +
      " №" +
      stop.number +
      "</span>" +
      (count > 1
        ? '<span class="move">' +
          button(
            "up",
            stop.id,
            arrow("M12 19V5M5 12l7-7 7 7"),
            "",
            'aria-label="' + escape(t.up) + '"' + (index ? "" : " disabled")
          ) +
          button(
            "down",
            stop.id,
            arrow("M12 5v14M5 12l7 7 7-7"),
            "",
            'aria-label="' +
              escape(t.down) +
              '"' +
              (index < count - 1 ? "" : " disabled")
          ) +
          "</span>"
        : "") +
      '</div><h2 class="address">' +
      escape(stop.address) +
      "</h2>" +
      (stop.name ? '<p class="who">' + escape(stop.name) + "</p>" : "") +
      (stop.note ? '<p class="note">' + escape(stop.note) + "</p>" : "") +
      (stop.monthlyAsk
        ? '<p class="wait">' +
          t.monthly(stop.monthlyAsk.months, money(stop.monthlyAsk.perMonth)) +
          "</p>"
        : "") +
      (stop.problem
        ? '<div class="wait"><b>' +
          t.reasons[stop.problem] +
          "</b><p>" +
          t.told +
          "</p>" +
          button("undo", stop.id, t.undo) +
          "</div>"
        : "") +
      '<div class="two"><a class="b" href="tel:' +
      escape(stop.phone) +
      '">' +
      t.call +
      '</a><a class="b" target="_blank" rel="noreferrer" href="https://yandex.uz/maps/?text=' +
      where +
      '">' +
      t.map +
      '</a></div><a class="link" target="_blank" rel="noreferrer" href="https://www.google.com/maps/search/?api=1&amp;query=' +
      where +
      '">' +
      t.google +
      '</a><ul class="goods">' +
      stop.items
        .map(function (item) {
          return (
            "<li><b>" + item.quantity + " ×</b> " + escape(item.name) + "</li>"
          )
        })
        .join("") +
      "</ul>" +
      drawActions(stop) +
      "</section>"
    )
  }

  var drawStopRow = function (stop) {
    return (
      '<div class="sheet">' +
      button(
        "open",
        stop.id,
        "<b>" +
          escape(stop.address) +
          '</b><span class="soft">' +
          escape(
            stop.problem ? COPY[lang].reasons[stop.problem] : stop.name || ""
          ) +
          "</span><b>" +
          (stop.total ? money(stop.total) : "") +
          "</b>",
        "row"
      ) +
      "</div>"
    )
  }

  var drawLanguages = function () {
    return (
      '<div class="langs" role="group">' +
      Object.keys(COPY)
        .map(function (code) {
          return button(
            "lang",
            code,
            code.toUpperCase(),
            "",
            'aria-pressed="' + (code === lang) + '"'
          )
        })
        .join("") +
      "</div>"
    )
  }

  var drawNothing = function (title, hint) {
    return (
      "<header><span></span>" +
      drawLanguages() +
      '</header><section class="nothing"><h1>' +
      title +
      "</h1><p>" +
      hint +
      "</p></section>"
    )
  }

  var drawGone = function () {
    var t = COPY[lang]
    var lost = memory.queue.filter(function (tap) {
      return tap.kind === "delivered"
    })

    return (
      drawNothing(t.gone, t.goneHint) +
      (lost.length
        ? '<div class="sheet stop"><p>' +
          t.unsent +
          "</p>" +
          lost
            .map(function (tap) {
              return (
                "<p><b>№" + tap.number + ", " + money(tap.total) + "</b></p>"
              )
            })
            .join("") +
          "</div>"
        : "")
    )
  }

  var drawList = function () {
    var t = COPY[lang]
    var view = current()
    var total = view.stops.reduce(function (sum, stop) {
      return sum + stop.total
    }, 0)
    var now = Date.now()

    if (!find(view.stops, opened)) {
      opened = view.stops.length ? view.stops[0].id : null
      step = null
    }

    return (
      "<header><h1>" +
      escape(view.shop || view.name) +
      "</h1>" +
      drawLanguages() +
      '<p class="day">' +
      (view.stops.length
        ? t.stops(view.stops.length) + ", " + t.toTake(money(total))
        : escape(view.name)) +
      "</p></header>" +
      memory.notices
        .map(function (notice) {
          return (
            '<div class="wait sheet" role="alert"><p>' +
            t[notice.result](notice.number) +
            "</p>" +
            button("dismiss", notice.key, t.ok) +
            "</div>"
          )
        })
        .join("") +
      (view.stops.length
        ? view.stops
            .map(function (stop, index) {
              return stop.id === opened
                ? drawOpenStop(stop, index, view.stops.length)
                : drawStopRow(stop)
            })
            .join("")
        : '<section class="sheet nothing"><h2>' +
          t.empty +
          '</h2><p class="soft">' +
          t.emptyHint +
          "</p></section>") +
      (view.cash > 0
        ? '<section class="sheet held"><span><b>' +
          t.held +
          '</b><br><span class="soft">' +
          t.heldHint +
          '</span></span><span class="sum">' +
          money(view.cash) +
          "</span></section>"
        : "") +
      (view.done.length
        ? '<h2 class="title">' +
          t.done +
          '</h2><ul class="sheet">' +
          view.done
            .map(function (order) {
              return (
                '<li class="row done"><span>№' +
                order.number +
                ", " +
                money(order.total) +
                '<br><span class="soft">' +
                escape(order.address) +
                "</span></span>" +
                (order.undoUntil > now
                  ? button("undo", order.id, t.undo)
                  : "") +
                "</li>"
              )
            })
            .join("") +
          "</ul>"
        : "") +
      (memory.queue.length && hasFailed
        ? '<p class="bar" role="status">' +
          t.waiting(memory.queue.length) +
          "</p>"
        : "")
    )
  }

  var drawn = ""

  var draw = function () {
    var html
    if (isGone) {
      html = drawGone()
    } else if (!memory.page) {
      html = drawNothing(COPY[lang].noNetwork, COPY[lang].noNetworkHint)
    } else {
      html = drawList()
    }

    document.documentElement.lang = lang
    if (html === drawn) return

    var focused = document.activeElement
    var place =
      focused && focused.dataset && focused.dataset.act
        ? '[data-act="' +
          focused.dataset.act +
          '"][data-id="' +
          focused.dataset.id +
          '"]'
        : null
    drawn = html
    app.innerHTML = html
    var again = place && app.querySelector(place)
    if (again) again.focus({ preventScroll: true })
  }

  /* ── sending ────────────────────────────────────────────────────────── */

  var ask = function (body) {
    var request = new AbortController()
    var timer = setTimeout(function () {
      request.abort()
    }, TIMEOUT_MS)

    return fetch(location.pathname, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: request.signal,
    })
      .then(function (response) {
        if (!response.ok) throw new Error("Unavailable")
        return response.json()
      })
      .then(
        function (answer) {
          clearTimeout(timer)
          if (answer.status === "busy") throw new Error("Busy")
          return answer
        },
        function (error) {
          clearTimeout(timer)
          throw error
        }
      )
  }

  /** The oldest first, one at a time, and out of the queue only when answered. */
  var send = function () {
    if (isSending || isGone) return
    read()
    var tap = memory.queue[0]
    if (!tap) {
      hasFailed = false
      draw()
      return
    }

    isSending = true
    // From here on it may have arrived, whatever the network says.
    tap.isTried = true
    write()
    ask(tap).then(
      function (answer) {
        isSending = false
        hasFailed = false
        read()
        if (answer.status !== "gone") {
          memory.queue = memory.queue.filter(function (other) {
            return other.key !== tap.key
          })
          if (answer.result && answer.result !== "ok") {
            memory.notices.push({
              key: tap.key,
              number: tap.number,
              result: answer.result,
            })
          }
        }
        take(answer)
        write()
        draw()
        send()
      },
      function () {
        isSending = false
        hasFailed = true
        draw()
      }
    )
  }

  var refresh = function () {
    if (document.hidden || isSending) return
    if (memory.queue.length) {
      send()
      return
    }
    ask({ action: "open" }).then(
      function (answer) {
        read()
        // A tap made meanwhile is newer than this answer.
        if (memory.queue.length) return
        take(answer)
        write()
        draw()
      },
      function () {
        /* The list on the page is still the last one known. */
      }
    )
  }

  var add = function (tap) {
    read()
    tap.key = newKey()
    memory.queue.push(tap)
    write()
    step = null
    draw()
    send()
  }

  var tapOn = function (id, kind, reason) {
    var view = current()
    var order = find(view.stops, id) || find(view.done, id)
    if (!order) return

    read()
    var last = memory.queue[memory.queue.length - 1]
    if (
      kind === "undo" &&
      last &&
      last.orderId === id &&
      last.kind !== "undo" &&
      !last.isTried
    ) {
      // It never left the phone, so there is nothing to take back.
      memory.queue.pop()
      write()
      draw()
      return
    }

    add({
      action: "tap",
      orderId: id,
      kind: kind,
      reason: reason,
      number: order.number,
      total: order.total,
    })
  }

  var move = function (id, by) {
    var ids = current().stops.map(function (stop) {
      return stop.id
    })
    var from = ids.indexOf(id)
    ids.splice(from, 1)
    ids.splice(from + by, 0, id)
    read()
    // Only the last arrangement matters; one already on its way is left alone.
    memory.queue = memory.queue.filter(function (tap, index) {
      return tap.action !== "arrange" || (isSending && index === 0)
    })
    add({ action: "arrange", orderIds: ids })
  }

  app.addEventListener("click", function (event) {
    var target = event.target.closest("[data-act]")
    if (!target) return
    var id = target.dataset.id

    switch (target.dataset.act) {
      case "lang":
        lang = id
        try {
          localStorage.setItem("courier-lang", id)
        } catch (_) {
          /* Only until the page is closed. */
        }
        break
      case "open":
        opened = id
        step = null
        break
      case "confirm":
      case "reasons":
        step = target.dataset.act
        stepAt = Date.now()
        break
      case "back":
        step = null
        break
      case "deliver":
        if (Date.now() - stepAt > SETTLE_MS) tapOn(id, "delivered")
        return
      case "problem":
        if (Date.now() - stepAt > SETTLE_MS)
          tapOn(id, "problem", target.dataset.reason)
        return
      case "undo":
        tapOn(id, "undo")
        return
      case "up":
        move(id, -1)
        return
      case "down":
        move(id, 1)
        return
      case "dismiss":
        read()
        memory.notices = memory.notices.filter(function (notice) {
          return notice.key !== id
        })
        write()
        break
    }

    draw()
    if (target.dataset.act === "open") {
      var stop = app.querySelector(".stop")
      if (stop) stop.scrollIntoView({ block: "nearest" })
    }
  })

  /* ── start ──────────────────────────────────────────────────────────── */

  lang = pickLanguage()
  take(first)
  write()
  draw()
  send()

  // A copy the phone kept may be old, and a failed one says nothing.
  if (first.status !== "ok" || Date.now() - first.at > 20000) refresh()

  window.addEventListener("online", refresh)
  document.addEventListener("visibilitychange", refresh)
  setInterval(function () {
    if (memory.queue.length) send()
  }, RETRY_MS)
  setInterval(function () {
    if (memory.queue.length || isGone) return
    draw()
    refresh()
  }, REFRESH_MS)

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker
      .register("/courier/sw.js", { scope: "/courier/" })
      .catch(function () {
        /* It only opens the page without a network. */
      })
  }
})()
