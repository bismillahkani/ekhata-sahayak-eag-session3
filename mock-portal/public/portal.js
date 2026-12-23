// Page script of the MOCK portal: sends the form to /api/submit and shows the
// acknowledgement with the application number.
(function () {
  const form = document.getElementById("ekhata-form");
  if (!form) return;
  const errorBox = document.getElementById("form-error");

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    errorBox.hidden = true;
    const fields = {};
    for (const el of form.querySelectorAll("input, select, textarea")) {
      fields[el.id] = el.type === "checkbox" ? el.checked : el.value.trim();
    }
    const button = document.getElementById("submit-btn");
    button.disabled = true;
    try {
      const res = await fetch("/api/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fields }),
      });
      const data = await res.json();
      if (!res.ok) {
        errorBox.textContent = data.error_kn + (data.missing ? ": " + data.missing.join(", ") : "");
        errorBox.hidden = false;
        button.disabled = false;
        return;
      }
      document.getElementById("ack-number").textContent = data.application_number;
      document.getElementById("ack").hidden = false;
      form.hidden = true;
    } catch (e) {
      errorBox.textContent = "ಸರ್ವರ್ ಸಂಪರ್ಕ ವಿಫಲವಾಗಿದೆ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.";
      errorBox.hidden = false;
      button.disabled = false;
    }
  });
})();
