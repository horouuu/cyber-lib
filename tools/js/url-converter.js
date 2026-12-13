      const input = document.getElementById("input");
      const output = document.getElementById("output");
      const filter = document.getElementById("filter");
      const hint = document.getElementById("hint");
      const copy = document.getElementById("copy");
      function encodeCharacter(char) {
        return Array.from(
          new TextEncoder().encode(char),
          (byte) => "%" + byte.toString(16).toUpperCase().padStart(2, "0"),
        ).join("");
      }
      const enableBase64 = document.getElementById("enableBase64");
      const settings = document.getElementById("base64Settings");
      const intermediate = document.getElementById("intermediate");
      const autoPad = document.getElementById("autoPad");
      const removePadding = document.getElementById("removePadding");
      function base64Encode(value, url, pad, strip) {
        const bytes = new TextEncoder().encode(value);
        let binary = "";
        for (const byte of bytes) binary += String.fromCharCode(byte);
        let result = btoa(binary).replace(/=+$/, "");
        if (url) result = result.replace(/\+/g, "-").replace(/\//g, "_");
        if (pad) result += "=".repeat((4 - (result.length % 4)) % 4);
        if (strip) result = result.replace(/=+$/, "");
        return result;
      }
      function base64Decode(value, url, pad) {
        let v = value.replace(/[\t\n\r ]/g, "");
        if (
          !(url ? /^[A-Za-z0-9_-]*={0,2}$/ : /^[A-Za-z0-9+/]*={0,2}$/).test(v)
        )
          throw new Error("Invalid Base64 alphabet or padding");
        if (url) v = v.replace(/-/g, "+").replace(/_/g, "/");
        if (pad && !v.endsWith("=")) v += "=".repeat((4 - (v.length % 4)) % 4);
        if (v.length % 4 !== 0)
          throw new Error("Invalid or missing Base64 padding");
        return new TextDecoder("utf-8", { fatal: true }).decode(
          Uint8Array.from(atob(v), (c) => c.charCodeAt(0)),
        );
      }
      let decoding = false;
      function update() {
        document.getElementById("urlSettings").hidden = decoding;
        document.getElementById("removePaddingLabel").hidden = decoding;
        document.getElementById("intermediateLabel").textContent = decoding
          ? "URL-decoded Base64 input"
          : "Base64 output";
        input.placeholder = decoding
          ? "Enter text to decode..."
          : "Enter text to encode...";
        document.getElementById("error").textContent = "";
        intermediate.value = "";
        if (decoding) {
          settings.hidden = !enableBase64.checked;
          try {
            let value = decodeURIComponent(input.value);
            if (enableBase64.checked) {
              intermediate.value = value;
              value = base64Decode(
                value,
                document.querySelector("input[name=alphabet]:checked").value ===
                  "base64url",
                autoPad.checked,
              );
            }
            output.value = value;
          } catch (e) {
            output.value = "";
            document.getElementById("error").textContent = e.message;
          }
          return;
        }

        settings.hidden = !enableBase64.checked;
        let source = input.value;
        if (enableBase64.checked) {
          source = base64Encode(
            source,
            document.querySelector("input[name=alphabet]:checked").value ===
              "base64url",
            autoPad.checked,
            removePadding.checked,
          );
          intermediate.value = source;
        } else intermediate.value = "";
        const full =
          document.querySelector("input[name=mode]:checked").value === "full";
        filter.disabled = full;
        hint.textContent = full
          ? "All non-alphanumeric characters are encoded."
          : "Standard component encoding plus any literal characters in the filter.";
        const chars = new Set(filter.value);
        try {
          output.value = Array.from(source, (char) =>
            full
              ? /^[A-Za-z0-9]$/.test(char)
                ? char
                : encodeCharacter(char)
              : chars.has(char)
                ? encodeCharacter(char)
                : encodeURIComponent(char),
          ).join("");
        } catch {
          output.value = "Invalid Unicode input";
        }
      }
      const directions = document.querySelectorAll("button[name=direction]");
      directions.forEach((button) => {
        button.addEventListener("click", () => {
          decoding = button.value === "decode";
          directions.forEach((item) => {
            item.setAttribute("aria-pressed", String(item === button));
          });
          update();
        });
      });
      input.addEventListener("input", update);
      filter.addEventListener("input", update);
      document
        .querySelectorAll("input[name=mode]")
        .forEach((el) => el.addEventListener("change", update));
      [
        enableBase64,
        autoPad,
        removePadding,
        ...document.querySelectorAll("input[name=alphabet]"),
      ].forEach((el) => el.addEventListener("change", update));
      copy.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(output.value);
        } catch {
          output.select();
          if (!document.execCommand("copy")) return;
        }
        copy.textContent = "Copied!";
        setTimeout(() => (copy.textContent = "Copy output"), 1000);
      });
      document.getElementById("clear").addEventListener("click", () => {
        input.value = "";
        update();
        input.focus();
      });
      update();
