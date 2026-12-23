// Page script of the MOCK portal's status page.
(function () {
  const form = document.getElementById("status-form");
  const err = document.getElementById("status-error");
  const result = document.getElementById("status-result");

  async function show(appNo) {
    err.hidden = true;
    result.hidden = true;
    const res = await fetch("/api/status?app=" + encodeURIComponent(appNo));
    const data = await res.json();
    if (!res.ok) {
      err.textContent = data.error_kn;
      err.hidden = false;
      return;
    }
    document.getElementById("status-title").textContent = data.application_number + ": " + data.status_kn + " (" + data.step + "/" + data.total_steps + ")";
    document.getElementById("status-remarks").textContent = data.remarks_kn;
    const list = document.getElementById("status-timeline");
    list.textContent = "";
    for (const h of data.history) {
      const li = document.createElement("li");
      li.textContent = h.status_kn + " · " + new Date(h.at).toLocaleString("kn-IN");
      list.appendChild(li);
    }
    result.hidden = false;
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    show(document.getElementById("app-no").value.trim());
  });
  const fromUrl = new URLSearchParams(location.search).get("app");
  if (fromUrl) {
    document.getElementById("app-no").value = fromUrl;
    show(fromUrl);
  }
})();
