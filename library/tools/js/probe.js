const records = document.getElementById("records");
const template = document.getElementById("record");
const connection = document.getElementById("status");
const empty = document.getElementById("empty");
const clear = document.getElementById("clear");

clear.addEventListener("click", () => {
  records.replaceChildren();
  empty.hidden = false;
  clear.disabled = true;
});

function addRecord(id, lines) {
  const request = /^(\S+) (.+) HTTP\/[\d.]+$/.exec(lines[0]);
  if (!request) return;

  const card = template.content.firstElementChild.cloneNode(true);
  card.querySelector("small").textContent = "#" + id;
  card.querySelector("strong").textContent = request[1];
  card.querySelector("code").textContent = request[2];
  card.querySelector("time").textContent = new Date().toLocaleTimeString();
  card.querySelector("pre").textContent = lines.join("\n");
  records.prepend(card);
  if (records.childElementCount > 200) records.lastElementChild.remove();
  empty.hidden = true;
  clear.disabled = false;
}

// Probe sends the SSE blank line only when the next request arrives.
// Dispatch on the matching closing marker so the latest request is visible.
async function readRecords(body) {
  const reader = body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  let id = null;
  let lines = [];
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) return;
      const parts = (buffer + value).split(/\r?\n/);
      buffer = parts.pop();
      for (const line of parts) {
        if (!line.startsWith("data:")) continue;
        const data = line.replace(/^data: ?/, "");
        const marker = /^----- REQUEST (\d+) -----$/.exec(data);
        if (marker) {
          if (marker[1] === id) {
            addRecord(id, lines);
            id = null;
          } else {
            id = marker[1];
          }
          lines = [];
        } else if (id !== null) {
          lines.push(data);
        }
      }
    }
  } finally {
    await reader.cancel();
  }
}

async function connect() {
  try {
    const response = await fetch("https://probe.private.coronne.io/logs", {
      headers: { Accept: "text/event-stream" },
      cache: "no-store"
    });
    if (!response.ok || !response.headers.get("content-type")?.startsWith("text/event-stream")) {
      throw new Error("Unexpected stream response");
    }
    connection.textContent = "Live: probe.private.coronne.io";
    connection.toggleAttribute("data-live", true);
    await readRecords(response.body);
  } catch (error) {
    console.warn("Probe stream unavailable", error);
  }
  connection.toggleAttribute("data-live", false);
  connection.textContent = "Disconnected. Retrying in 5 seconds...";
  setTimeout(connect, 5000);
}

connect();

const originForm = document.getElementById("origin-form");
const originInput = document.getElementById("origin");
const originList = document.getElementById("origins");
const originStatus = document.getElementById("origin-status");
const refresh = document.getElementById("refresh");

async function requestOrigins(method, origin) {
  const url = new URL("https://probe.private.coronne.io/origins");
  if (origin) url.searchParams.set("origin", origin);
  const response = await fetch(url, { method, cache: "no-store" });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || "Origin request failed.");
  return data;
}

function originRow(origin) {
  const row = document.createElement("li");
  row.textContent = origin;
  const remove = document.createElement("button");
  remove.textContent = "Remove";
  remove.setAttribute("aria-label", "Remove " + origin);
  remove.addEventListener("click", () => updateOrigins("DELETE", origin));
  row.append(remove);
  return row;
}

async function updateOrigins(method = "GET", origin) {
  if (refresh.disabled) return;
  const buttons = document.querySelectorAll("aside button");
  buttons.forEach(button => button.disabled = true);
  originInput.readOnly = true;
  originStatus.removeAttribute("data-error");
  originStatus.textContent = "Loading origins…";
  let message = "";
  try {
    if (method !== "GET") {
      const result = await requestOrigins(method, origin);
      message = result.message;
      if (method === "POST") originForm.reset();
    }
    const { hosts } = await requestOrigins("GET");
    originList.replaceChildren(...hosts.map(originRow));
    originStatus.textContent = message || (hosts.length ? "" : "No allowed origins.");
  } catch (error) {
    originStatus.toggleAttribute("data-error", true);
    originStatus.textContent = message
      ? message + ". Could not refresh the list."
      : "Could not update origins. " + error.message;
  } finally {
    originInput.readOnly = false;
    buttons.forEach(button => button.disabled = false);
  }
}

originForm.addEventListener("submit", event => {
  event.preventDefault();
  const origin = originInput.value.trim();
  try {
    const url = new URL(origin);
    if (["http:", "https:"].includes(url.protocol) && url.origin === origin) {
      updateOrigins("POST", origin);
      return;
    }
  } catch {
    // Show the same guidance for malformed URLs and unsupported origins.
  }
  originStatus.toggleAttribute("data-error", true);
  originStatus.textContent = "Enter an HTTP or HTTPS origin without a path or trailing slash.";
});

refresh.addEventListener("click", () => updateOrigins());
updateOrigins();

const originToggle = document.getElementById("toggle-origins");
const originPanel = document.getElementById("origin-panel");

originToggle.addEventListener("click", () => {
  originPanel.hidden = !originPanel.hidden;
  originToggle.setAttribute("aria-expanded", String(!originPanel.hidden));
  originToggle.textContent = originPanel.hidden ? "Show origins" : "Hide origins";
});
