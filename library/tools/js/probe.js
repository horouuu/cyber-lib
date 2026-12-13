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
    connection.textContent = "Live: private.probe.coronne.io";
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
