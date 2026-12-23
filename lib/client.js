// 浏览器半边：在会话顶部工具栏放一个“工作区”按钮，点开插件面板。
// 只依赖宿主内置的 react 和 slots 服务，不引入额外包。

window.__ModuleLoader__.load({
  id: "dsh-hybrid-workspace-v2",
  factory: (require) => {
    var module = { exports: {} };
    var exports = module.exports;
    var React = require("react");

    var buttonStyle = {
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      flex: "0 0 auto",
      alignSelf: "center",
      boxSizing: "border-box",
      height: "24px",
      minHeight: "24px",
      maxHeight: "24px",
      width: "auto",
      minWidth: "0",
      padding: "0 8px",
      border: "1px solid var(--dsw-alias-border-l2, #d0d0d0)",
      borderRadius: "6px",
      background: "var(--dsw-alias-bg-layer-1, transparent)",
      color: "var(--dsw-alias-label-secondary, #666)",
      font: "inherit",
      fontSize: "11px",
      lineHeight: "1",
      cursor: "pointer",
      whiteSpace: "nowrap"
    };

    function panelHref() {
      // DSH 桌面端主窗口运行在 dsh-app://app/ 自定义协议下，origin 可能是
      // "null" 或非标准值；用当前完整地址作 base，避免 new URL 直接抛错。
      try {
        return new URL("hybrid-workspace/", window.location.href).href;
      } catch (error) {
        return "/hybrid-workspace/";
      }
    }

    function hostHttpBase() {
      var transport = globalThis.__DSH_TRANSPORT__;
      var base = transport && transport.streamBaseUrl;
      return typeof base === "string" ? base.replace(/\/+$/, "") : "";
    }

    function apiHref() {
      // 必须走当前 dsh-app 同源转发；直接使用 streamBaseUrl 会带上
      // dsh-app Origin，而 Host 的 loopback sameOrigin 校验会拒绝跨 Origin 请求。
      try {
        return new URL("hybrid-workspace/api", window.location.href).href;
      } catch (error) {
        return "/hybrid-workspace/api";
      }
    }

    function backgroundApi(payload) {
      var href = apiHref();
      return fetch(href, {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload)
      }).then(function (res) {
        return res.text().then(function (raw) {
          var data;
          try { data = raw ? JSON.parse(raw) : {}; } catch (error) { data = { error: "服务返回了无法识别的响应" }; }
          if (!res.ok || data.error) throw new Error(data.error || "操作失败");
          return data;
        });
      });
    }

    var dockButtonStyle = Object.assign({}, buttonStyle, { height: "22px", minHeight: "22px", maxHeight: "22px" });

    function BackgroundReferenceDock(props) {
      var sessionId = props && (props.sessionId || props.id);
      var state = React.useState(null), ref = state[0], setRef = state[1];
      var openState = React.useState(false), open = openState[0], setOpen = openState[1];
       var candidatesState = React.useState([]), candidates = candidatesState[0], setCandidates = candidatesState[1];
       var messagesState = React.useState([]), referenceMessages = messagesState[0], setReferenceMessages = messagesState[1];
       var pickerState = React.useState(false), messagePickerOpen = pickerState[0], setMessagePickerOpen = pickerState[1];
       var messageStartState = React.useState(null), messageStart = messageStartState[0], setMessageStart = messageStartState[1];
       var turnRangeState = React.useState({ startTurn: null, endTurn: null }), turnRange = turnRangeState[0], setTurnRange = turnRangeState[1];
       var turnSearchState = React.useState(""), turnSearch = turnSearchState[0], setTurnSearch = turnSearchState[1];
       var turnResultsState = React.useState([]), turnResults = turnResultsState[0], setTurnResults = turnResultsState[1];
       var pendingState = React.useState(null), pendingCandidate = pendingState[0], setPendingCandidate = pendingState[1];
       var queryState = React.useState(""), query = queryState[0], setQuery = queryState[1];
       var scopeState = React.useState("all"), selectedScope = scopeState[0], setSelectedScope = scopeState[1];
       var associationState = React.useState("persistent"), association = associationState[0], setAssociation = associationState[1];
      var rootRef = React.useRef(null);
      var loadingState = React.useState(false), loading = loadingState[0], setLoading = loadingState[1];
      var errorState = React.useState(""), error = errorState[0], setError = errorState[1];
      React.useEffect(function () {
        if (!sessionId) return;
        var cancelled = false;
        backgroundApi({ op: "backgroundGet", sessionId: sessionId }).then(function (data) {
            if (!cancelled) { var next = data.backgroundReference || null; setRef(next); if (next && next.scope) setSelectedScope(next.scope.type || "all"); if (next) setAssociation(next.association || "persistent"); }
        }).catch(function () { /* status remains actionable even when snapshot is unavailable */ });
        return function () { cancelled = true; };
      }, [sessionId]);
      React.useEffect(function () {
        if (!open || !sessionId) return;
        var cancelled = false;
        var timer = setTimeout(function () {
          setLoading(true);
          backgroundApi({ op: "backgroundCandidates", sessionId: sessionId, query: query }).then(function (data) {
            if (!cancelled) setCandidates(Array.isArray(data.candidates) ? data.candidates : []);
          }).catch(function (e) { if (!cancelled) setError(e.message); })
            .finally(function () { if (!cancelled) setLoading(false); });
        }, query ? 180 : 0);
        return function () { cancelled = true; clearTimeout(timer); };
      }, [open, sessionId, query]);
      React.useEffect(function () {
        if (!open) return;
        var closeOnOutside = function (event) {
          if (rootRef.current && !rootRef.current.contains(event.target)) setOpen(false);
        };
        document.addEventListener("mousedown", closeOnOutside);
        document.addEventListener("touchstart", closeOnOutside);
        return function () {
          document.removeEventListener("mousedown", closeOnOutside);
          document.removeEventListener("touchstart", closeOnOutside);
        };
      }, [open]);
      var load = function () {
        // 先打开菜单再请求，网络/权限失败也要给用户可见反馈；此前只有
        // 请求成功后才 setOpen，401/路径错误会表现成“按钮完全没反应”。
         if (open) { setOpen(false); return; }
         setOpen(true); setError(""); setQuery("");
         // 每次打开都重新读取一次关联状态，保证来源会话改名后立即同步。
         if (sessionId) {
           backgroundApi({ op: "backgroundGet", sessionId: sessionId }).then(function (data) {
                 var next = data.backgroundReference || null; setRef(next); if (next && next.scope) setSelectedScope(next.scope.type || "all"); if (next) setAssociation(next.association || "persistent");
           }).catch(function () { /* 保留当前状态，候选列表仍可使用 */ });
         }
         if (!sessionId) { setError("当前会话 ID 不可用，请先发送一条消息"); return; }
         setLoading(true);
      };
       var choose = function (item) {
        setLoading(true); setError("");
        backgroundApi({
          op: "backgroundSet", sessionId: sessionId, sourceSessionId: item.sessionId,
          sourceWorkspaceId: item.workspaceId, sourceWorkspaceName: item.workspaceName,
            sourceTitle: item.displayTitle || item.label || item.title || item.name || item.sessionId,
             scope: selectedScope === "recent" ? { type: "recent", turns: 3 } : { type: "all" },
             association: association
         }).then(function (data) { setRef(data.backgroundReference); setPendingCandidate(null); setReferenceMessages([]); setMessagePickerOpen(false); setOpen(false); })
           .catch(function (e) { setError(e.message); }).finally(function () { setLoading(false); });
       };
       var inspectCandidate = function (item) {
         setPendingCandidate(item); setError("");
         if (selectedScope !== "messages") return;
         setLoading(true);
          backgroundApi({ op: "backgroundSearch", sessionId: sessionId, sourceSessionId: item.sessionId, query: "" })
            .then(function (data) { setTurnResults(Array.isArray(data.turns) ? data.turns : []); setTurnRange({ startTurn: null, endTurn: null }); setMessagePickerOpen(true); })
           .catch(function (e) { setError(e.message); })
           .finally(function () { setLoading(false); });
       };
        var confirmPending = function () {
         if (!pendingCandidate) { setError("请先选择来源会话"); return; }
          choose(pendingCandidate);
        };
        var searchTurns = function () {
          var sourceSessionId = (pendingCandidate && pendingCandidate.sessionId) || (ref && ref.sourceSessionId);
          if (!sourceSessionId) { setError("请先选择来源会话"); return; }
          setLoading(true); setError("");
          backgroundApi({ op: "backgroundSearch", sessionId: sessionId, sourceSessionId: sourceSessionId, query: turnSearch })
            .then(function (data) { setTurnResults(Array.isArray(data.turns) ? data.turns : []); })
            .catch(function (e) { setError(e.message); }).finally(function () { setLoading(false); });
        };
        var chooseTurn = function (turn, edge) {
          var next = Object.assign({}, turnRange);
          if (edge === "start") next.startTurn = turn; else next.endTurn = turn;
          if (next.startTurn != null && next.endTurn != null && next.endTurn < next.startTurn) { var swap = next.startTurn; next.startTurn = next.endTurn; next.endTurn = swap; }
          setTurnRange(next);
          setRange({ startSeq: next.startTurn || turn, endSeq: next.endTurn || next.startTurn || turn });
        };
      var clear = function () { setLoading(true); backgroundApi({ op: "backgroundClear", sessionId: sessionId })
        .then(function () { setRef(null); setOpen(false); }).catch(function (e) { setError(e.message); })
        .finally(function () { setLoading(false); }); };
       var refresh = function () { setLoading(true); backgroundApi({ op: "backgroundRefresh", sessionId: sessionId })
        .then(function (data) { setRef(data.backgroundReference); }).catch(function (e) { setError(e.message); })
         .finally(function () { setLoading(false); }); };
       var loadReferenceMessages = function () {
         var sourceSessionId = (pendingCandidate && pendingCandidate.sessionId) || (ref && ref.sourceSessionId);
         if (!sourceSessionId) { setError("请先选择来源会话"); return; }
         setLoading(true); setError("");
          backgroundApi({ op: "backgroundSearch", sessionId: sessionId, sourceSessionId: sourceSessionId, query: turnSearch })
            .then(function (data) { setTurnResults(Array.isArray(data.turns) ? data.turns : []); setTurnRange({ startTurn: null, endTurn: null }); setMessagePickerOpen(true); })
           .catch(function (e) { setError(e.message); })
           .finally(function () { setLoading(false); });
       };
       var selectReferenceMessage = function (seq) {
         if (messageStart == null) { setMessageStart(seq); setRange({ startSeq: seq, endSeq: seq }); return; }
         setRange({ startSeq: Math.min(messageStart, seq), endSeq: Math.max(messageStart, seq) });
         setMessageStart(null);
       };
       var stateLabel = ref && ref.status === "error" ? "需重试" : ref && ref.status === "consumed" ? "已使用" : ref && ref.status === "ready" ? "已就绪" : ref ? "下次发送时更新" : "未关联";
       var label = ref ? "跨会话关联：" + (ref.sourceTitle || "已关联") : "跨会话关联";
       var visibleCandidates = candidates.slice().sort(function (a, b) { return Number(b.createdAt || 0) - Number(a.createdAt || 0); }).slice(0, 3);
       return React.createElement("div", { ref: rootRef, style: { position: "relative", display: "inline-flex", alignItems: "center", gap: "4px" } },
         React.createElement("button", { type: "button", title: label, "aria-label": label, style: dockButtonStyle, onClick: load }, loading ? "处理中…" : label),
         ref && React.createElement("span", { "aria-live": "polite", style: { fontSize: "11px", opacity: .72, whiteSpace: "nowrap" } }, stateLabel),
         ref && React.createElement("button", { type: "button", title: "标记来源更新，下次发送时重取", style: Object.assign({}, dockButtonStyle, { padding: "0 6px" }), disabled: loading, onClick: refresh }, "↻"),
         open && React.createElement("div", { style: { position: "absolute", bottom: "30px", left: 0, zIndex: 20, minWidth: "280px", maxWidth: "360px", maxHeight: "70vh", overflowY: "auto", padding: "10px", border: "1px solid var(--dsw-alias-border-l2, #d0d0d0)", borderRadius: "8px", background: "var(--dsw-alias-bg-layer-2, #fff)", boxShadow: "0 8px 24px rgba(0,0,0,.18)", color: "var(--dsw-alias-label-primary, #222)" } },
           React.createElement("div", { style: { display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: "12px", fontWeight: 600, marginBottom: "6px" } }, React.createElement("span", null, ref ? "当前关联" : "选择跨工作区来源"), React.createElement("button", { type: "button", onClick: function () { setOpen(false); }, style: { border: 0, background: "transparent", color: "inherit", cursor: "pointer", fontSize: "16px", lineHeight: 1 } }, "×")),
             ref && React.createElement("div", { style: { marginBottom: "6px", padding: "6px", borderRadius: "5px", background: "var(--dsw-alias-bg-layer-1, #f5f5f5)", fontSize: "11px" } }, React.createElement("strong", null, ref.sourceTitle || "未命名会话"), React.createElement("div", { style: { opacity: .68 } }, ref.sourceWorkspaceName || "跨工作区来源"), React.createElement("div", { style: { opacity: .68 } }, ref.scope && ref.scope.type === "recent" ? "最近 3 次对话" : "整个会话"), React.createElement("div", { style: { opacity: .68 } }, ref.association === "once" ? (ref.status === "consumed" ? "仅关联 1 次 · 已使用" : "仅关联 1 次") : "持续关联")),
           React.createElement("input", { value: query, onChange: function (e) { setQuery(e.target.value); }, placeholder: "搜索会话名称或工作区…", "aria-label": "搜索会话名称或工作区", style: { boxSizing: "border-box", width: "100%", height: "30px", marginBottom: "6px", padding: "0 8px", border: "1px solid var(--dsw-alias-border-l2, #d0d0d0)", borderRadius: "5px", background: "transparent", color: "inherit", font: "inherit", fontSize: "12px" } }),
            React.createElement("div", { style: { display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center", marginBottom: "6px", fontSize: "12px" } }, React.createElement("span", null, "引用范围："), [["all", "整个会话"], ["recent", "最近 3 次对话"]].map(function (pair) { return React.createElement("label", { key: pair[0], style: { whiteSpace: "nowrap" } }, React.createElement("input", { type: "radio", name: "background-scope", checked: selectedScope === pair[0], onChange: function () { setSelectedScope(pair[0]); } }), pair[1]); })),
            React.createElement("div", { style: { display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center", marginBottom: "6px", fontSize: "12px" } }, React.createElement("span", null, "关联方式："), [["persistent", "持续关联"], ["once", "仅关联 1 次"]].map(function (pair) { return React.createElement("label", { key: pair[0], style: { whiteSpace: "nowrap" } }, React.createElement("input", { type: "radio", name: "background-association", checked: association === pair[0], onChange: function () { setAssociation(pair[0]); } }), pair[1]); })),
            visibleCandidates.length ? visibleCandidates.map(function (item) { var title = item.displayTitle || item.title || item.name || item.label || "未命名会话"; var folder = item.cwd || item.workspaceName || item.folderPath || item.workspacePath || item.workspace || "未归档文件夹"; return React.createElement("button", { key: item.sessionId, type: "button", title: item.sessionId, onClick: function () { choose(item); }, style: { display: "block", width: "100%", padding: "7px 6px", border: 0, borderRadius: "5px", background: "transparent", textAlign: "left", color: "inherit", cursor: "pointer" } }, React.createElement("div", { style: { fontWeight: 500, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" } }, title), React.createElement("div", { style: { fontSize: "11px", opacity: .65, marginTop: "2px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" } }, folder)); }) : React.createElement("div", { style: { fontSize: "12px", opacity: .7, padding: "5px 0" } }, query ? "没有匹配的会话" : "没有可引用的跨工作区会话"),
           candidates.length > 3 && React.createElement("div", { style: { fontSize: "11px", opacity: .62, padding: "2px 6px 6px" } }, query ? "仅显示前 3 个匹配结果" : "仅显示最近 3 个，输入名称搜索更多"),
           ref && React.createElement("button", { type: "button", onClick: clear, style: { marginTop: "6px", border: 0, background: "transparent", color: "#b54b4b", cursor: "pointer", fontSize: "12px" } }, "解除关联"),
           error && React.createElement("div", { role: "alert", style: { marginTop: "6px", color: "#b54b4b", fontSize: "11px" } }, error)
         )
       );
     }

     function showPanelOverlay(href) {
      var old = document.getElementById("hybrid-workspace-overlay");
      if (old) old.remove();
      var overlay = document.createElement("div");
      overlay.id = "hybrid-workspace-overlay";
      overlay.setAttribute("style", [
        "position:fixed", "inset:0", "z-index:2147483000",
        "display:flex", "flex-direction:column",
        "background:#0b0e14", "color:#c9d1d9"
      ].join(";"));
      // DSH 桌面窗口使用 hiddenInset 标题栏，面板覆盖整个窗口后必须自己
      // 提供可拖拽区域，否则顶部没有任何地方能拖动窗口。macOS 左侧还要
      // 给红绿灯留出位置，否则标题会压在窗口按钮下面。
      var isMac = /Mac/.test(navigator.platform || "");
      var bar = document.createElement("div");
      bar.setAttribute("data-window-drag", "");
      bar.setAttribute("style", [
        "display:flex", "align-items:center", "justify-content:space-between",
        "box-sizing:border-box", "height:40px", "flex:0 0 40px",
        "padding:" + (isMac ? "0 8px 0 78px" : "0 8px 0 12px"),
        "-webkit-app-region:drag", "app-region:drag", "user-select:none",
        "border-bottom:1px solid #263041", "background:#111827",
        "font:12px/1.2 system-ui,-apple-system,sans-serif"
      ].join(";"));
      var title = document.createElement("span");
      title.textContent = "混合工作区 · 管理";
      var actions = document.createElement("span");
      actions.setAttribute("style", "display:flex;align-items:center;gap:8px;-webkit-app-region:no-drag;app-region:no-drag");
      var externalBase = hostHttpBase();
      if (externalBase) {
        var external = document.createElement("a");
        external.href = externalBase + "/hybrid-workspace/";
        external.target = "_blank";
        external.rel = "noreferrer";
        external.textContent = "浏览器打开";
        external.setAttribute("style", "color:#8fb8ea;text-decoration:none;font-size:12px;-webkit-app-region:no-drag;app-region:no-drag");
        actions.appendChild(external);
      }
      var close = document.createElement("button");
      close.type = "button";
      close.textContent = "关闭";
      close.setAttribute("style", [
        "height:24px", "padding:0 10px", "border:1px solid #3b4a63",
        "border-radius:6px", "background:#1b2433", "color:#d7e0ee",
        "font:inherit", "cursor:pointer", "-webkit-app-region:no-drag", "app-region:no-drag"
      ].join(";"));
      close.addEventListener("click", function () { overlay.remove(); });
      actions.appendChild(close);
      bar.appendChild(title);
      bar.appendChild(actions);
      var frame = document.createElement("iframe");
      frame.src = href;
      frame.title = "混合工作区管理面板";
      frame.setAttribute("style", "flex:1;width:100%;border:0;background:#0b0e14");
      overlay.appendChild(bar);
      overlay.appendChild(frame);
      document.body.appendChild(overlay);
    }

    function OpenPanelButton() {
      return React.createElement("button", {
        type: "button",
        title: "打开混合工作区管理面板",
        "aria-label": "打开混合工作区管理面板",
        style: buttonStyle,
        onClick: function () {
          var href = panelHref();
          // 不离开 DSH 主窗口：dsh-app 自定义协议下顶层导航并不可靠，window.open
          // 又会落到没有登录态的系统浏览器。这里直接在窗口内铺一个全屏 iframe，
          // 页面和 API 仍走 dsh-app://app 的同源转发。
          if (document.body) {
            showPanelOverlay(href);
            return;
          }
          try {
            window.location.assign(href);
          } catch (error) {
            // 没有 body 时只能交给宿主导航；失败就保持原页面，不伪造成功。
          }
        }
      }, "工作区");
    }

    function apply(ctx) {
      ctx.slots.inject("conversation.session.header.utilities", function () {
        return ctx.slots.register({
          name: "conversation.session.header.utilities",
          id: "hybrid-workspace-open",
          order: 90
        }, OpenPanelButton);
      });
      // 工具栏入口同时覆盖已有会话和“新会话”英雄态；dock 只在已有会话出现，
      // 因此不能把唯一入口放在 dock，否则新会话看不到按钮。
      ctx.slots.inject("conversation.input.left", function () {
        return ctx.slots.register({
          name: "conversation.input.left",
          id: "hybrid-workspace-background-reference",
          order: 35,
          label: "背景资料关联"
        }, BackgroundReferenceDock);
      });
    }

    exports.apply = apply;
    exports.inject = ["slots"];
    return module.exports;
  }
});
