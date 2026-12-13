const $ = (id) => document.getElementById(id),
  token = $("token"),
  parts = $("parts"),
  status = $("status");

let draftSource = null;
let editing = false,
  original = null;

const refs = {
  alg: "Cryptographic algorithm",
  typ: "Media type of the complete token",
  cty: "Media type of the secured content",
  kid: "Key identifier",
  jku: "JWK Set URL",
  jwk: "JSON Web Key",
  x5u: "X.509 certificate URL",
  x5c: "X.509 certificate chain (Base64 DER)",
  x5t: "SHA-1 certificate thumbprint",
  "x5t#S256": "SHA-256 certificate thumbprint",
  crit: "Critical extension parameters",
  b64: "Whether the JWS payload is Base64URL encoded",
  enc: "JWE content encryption algorithm",
  zip: "JWE compression algorithm",
  epk: "Ephemeral public key",
  apu: "Agreement PartyU information",
  apv: "Agreement PartyV information",
  iv: "Initialization vector",
  tag: "Authentication tag",
  p2s: "PBES2 salt input",
  p2c: "PBES2 iteration count",
  iss: "Issuer replicated as a header claim",
  sub: "Subject replicated as a header claim",
  aud: "Audience replicated as a header claim",
};

function showRefs() {
  $("refs").replaceChildren();

  for (const [k, v] of Object.entries(refs)) {
    if (!(k + " " + v).toLowerCase().includes($("filter").value.toLowerCase()))
      continue;

    const d = document.createElement("div");
    d.className = "ref";

    const c = document.createElement("code");
    c.textContent = k;

    const s = document.createElement("small");
    s.textContent = v;

    d.append(c, s);
    $("refs").append(d);
  }
}

$("filter").oninput = showRefs;
showRefs();

function decode(s) {
  if (!/^[A-Za-z0-9_-]*$/.test(s) || s.length % 4 === 1)
    throw Error("Invalid Base64URL segment");

  return Uint8Array.from(
    atob(
      s
        .replace(/-/g, "+")
        .replace(/_/g, "/")
        .padEnd(Math.ceil(s.length / 4) * 4, "="),
    ),
    (c) => c.charCodeAt(0),
  );
}

function toBase64(data) {
  let b = "";

  for (const n of data) b += String.fromCharCode(n);

  return btoa(b);
}

function encode(s) {
  return base64Url(new TextEncoder().encode(s));
}

function base64Url(data) {
  return toBase64(data).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function text(b) {
  return new TextDecoder("utf-8", {
    fatal: true,
  }).decode(b);
}

function bytes(b) {
  const wrap = document.createElement("div"),
    btn = document.createElement("button"),
    pre = document.createElement("pre");

  btn.className = "bytes";

  btn.innerHTML = `
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
    >
      <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/>
      <circle cx="12" cy="12" r="3"/>
    </svg> BYTES
  `;

  pre.hidden = true;

  pre.textContent =
    Array.from(b, (n) => "\\x" + n.toString(16).padStart(2, "0")).join("") ||
    "(empty)";

  btn.setAttribute("aria-expanded", "false");

  btn.onclick = () => {
    pre.hidden = !pre.hidden;
    btn.setAttribute("aria-expanded", String(!pre.hidden));
  };

  wrap.append(btn, pre);

  return wrap;
}

function binaryEditor(panel, data, name, update) {
  const input = document.createElement("textarea");
  const file = document.createElement("input");
  const preview = document.createElement("div");
  const note = document.createElement("small");
  const label = document.createElement("label");
  label.textContent = "Paste Base64 or Base64URL";
  label.htmlFor = input.id = name + "-base64";
  input.rows = 3;
  input.spellcheck = false;
  file.type = "file";
  const upload = document.createElement("label");
  upload.textContent = "Or choose a binary file";
  upload.htmlFor = file.id = name + "-file";
  panel.append(label, input, upload, file, note, preview);

  let revision = 0;
  let error;
  function display(value) {
    error = null;
    data = value;
    preview.replaceChildren(bytes(data));
    note.textContent = data.length + " bytes";
  }

  function invalidate(message) {
    error = message;
    preview.replaceChildren();
    note.textContent = message;
    update();
  }

  display(data);
  input.value = toBase64(data);
  input.oninput = () => {
    revision++;
    file.value = "";
    const value = input.value.replace(/\s/g, "").replace(/-/g, "+").replace(/_/g, "/");
    try {
      const decoded = Uint8Array.from(atob(value), c => c.charCodeAt(0));
      const canonical = toBase64(decoded);
      if (value !== canonical && value !== canonical.replace(/=+$/, ""))
        throw Error();
      display(decoded);
    } catch {
      return invalidate("Invalid Base64 for " + name + ".");
    }
    update();
  };

  file.onchange = async () => {
    const selected = file.files[0];
    if (!selected) return;
    const id = ++revision;
    invalidate("Reading " + name + " file…");
    try {
      const buffer = await selected.arrayBuffer();
      if (id !== revision || !panel.isConnected) return;
      display(new Uint8Array(buffer));
      input.value = toBase64(data);
      update();
    } catch {
      if (id === revision && panel.isConnected)
        invalidate("Could not read " + name + " file.");
    }
  };

  return () => {
    if (error) throw Error(error);
    return base64Url(data);
  };
}

function panel(name) {
  const d = document.createElement("section");
  d.className = "panel";

  const h = document.createElement("h2");
  h.textContent = name;

  d.append(h);
  parts.append(d);

  return d;
}

function render() {
  parts.replaceChildren();
  parts.hidden = true;

  status.textContent = "";
  status.className = "";

  original = null;
  $("edit").disabled = true;

  if (!token.value.trim()) return;

  try {
    const seg = token.value.trim().split(".");

    if (seg.length !== 3)
      throw Error("Expected three compact JWS segments (not encrypted JWE).");

    const raw = seg.map(decode);
    const header = JSON.parse(text(raw[0]));

    if (!header || typeof header !== "object" || Array.isArray(header))
      throw Error("Header must be a JSON object.");

    if (header.b64 === false)
      throw Error("Unencoded JWS payloads are not supported.");

    original = seg;
    $("edit").disabled = draftSource !== null;
    parts.hidden = false;

    const editors = [];
    const binary = new Map();

    for (let i = 0; i < 2; i++) {
      const p = panel(i === 0 ? "01 / Header" : "02 / Payload");

      let val;

      try {
        val = text(raw[i]);

        try {
          val = JSON.stringify(JSON.parse(val), null, 2);
        } catch {}
      } catch {
        if (editing) binary.set(i, binaryEditor(p, raw[i], "payload", update));
        else p.append(bytes(raw[i]));
        editors.push(null);
        continue;
      }

      const el = document.createElement(editing ? "textarea" : "pre");

      if (editing) {
        el.defaultValue = val;
        el.spellcheck = false;
        el.rows = 9;

        el.setAttribute("aria-label", i === 0 ? "Header JSON" : "Payload text");

        el.oninput = update;
        editors.push(el);
      } else {
        el.textContent = val;
        editors.push(null);
      }

      p.append(el);
    }

    const sig = panel("03 / Signature");
    if (editing) {
      binary.set(2, binaryEditor(sig, raw[2], "signature", update));
    } else {
      sig.append(bytes(raw[2]));

      const note = document.createElement("small");
      note.textContent = raw[2].length + " bytes";
      sig.append(note);
    }

    status.textContent = draftSource
      ? "Edit the fields below."
      : "Decoded successfully.";

    function update() {
      try {
        const h = JSON.parse(editors[0].value);

        if (!h || typeof h !== "object" || Array.isArray(h) || h.b64 === false)
          throw Error("Unsupported header");

        const next = original.slice();

        for (let i = 0; i < 2; i++) {
          if (editors[i] && editors[i].value !== editors[i].defaultValue) {
            const v = editors[i].value;

            try {
              next[i] = encode(JSON.stringify(JSON.parse(v)));
            } catch (e) {
              if (i === 0) throw e;

              next[i] = encode(v);
            }
          }
        }

        for (const [index, read] of binary) next[index] = read();
        token.value = next.join(".");
        $("construct").disabled = false;

        status.textContent =
          "Re-encoded. Signature has not been verified or recalculated.";

        status.className = "";
      } catch (e) {
        $("construct").disabled = draftSource !== null;
        status.textContent = e.message;
        status.className = "error";
      }
    }
  } catch (e) {
    status.textContent = e.message;
    status.className = "error";
  }
}

function mode(v) {
  editing = v;

  const constructing = draftSource !== null;
  token.readOnly = constructing;
  for (const id of ["view", "copy", "clear"]) $(id).disabled = constructing;
  $("view").setAttribute("aria-pressed", String(!v));
  $("edit").setAttribute("aria-pressed", String(v && !constructing));
  const action = constructing ? "Finish JWT" : "Construct JWT";
  $("construct").title = action;
  $("construct").setAttribute("aria-label", action);
  $("construct-icon").setAttribute("d", constructing ? "M4 12l5 5L20 6" : "M12 5v14M5 12h14");
  $("construct").disabled = false;
  $("discard").hidden = !constructing;
  render();
}

$("construct").onclick = () => {
  if (draftSource) {
    draftSource = null;
    mode(false);
    status.textContent = "Draft loaded. Signature has not been calculated or verified.";
    return;
  }

  draftSource = { value: token.value, editing };
  const header = JSON.stringify({ alg: "HS256", typ: "JWT" });
  token.value = [encode(header), encode("{}"), ""].join(".");
  mode(true);
};

$("discard").onclick = () => {
  const previous = draftSource;
  draftSource = null;
  token.value = previous.value;
  mode(previous.editing);
  $("construct").focus();
};

$("view").onclick = () => mode(false);
$("edit").onclick = () => mode(true);

token.oninput = render;
mode(false);

$("clear").onclick = () => {
  token.value = "";
  mode(false);
};

$("copy").onclick = async () => {
  try {
    await navigator.clipboard.writeText(token.value);
    status.textContent = "Copied to clipboard.";
  } catch {
    token.select();
    status.textContent = "Clipboard unavailable; press Ctrl+C.";
  }
};
