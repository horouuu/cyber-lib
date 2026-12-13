      const search = document.getElementById("search");
      const count = document.getElementById("count");
      const empty = document.getElementById("empty");
      const sections = [...document.querySelectorAll("main section")];
      const cards = [...document.querySelectorAll(".card")];

      function updateResults() {
        const terms = search.value
          .toLowerCase()
          .trim()
          .split(/\s+/)
          .filter(Boolean);
        let visible = 0;

        for (const card of cards) {
          const category = card
            .closest("section")
            .querySelector("h2").textContent;
          const content = (category + " " + card.textContent).toLowerCase();
          card.hidden = !terms.every((term) => content.includes(term));
          if (!card.hidden) visible++;
        }

        for (const section of sections) {
          section.hidden = !section.querySelector(".card:not([hidden])");
        }

        count.textContent = `${visible} ${visible === 1 ? "resource" : "resources"}`;
        empty.hidden = visible !== 0;
      }

      search.addEventListener("input", updateResults);
      search.addEventListener("keydown", (event) => {
        if (event.key === "Enter") {
          document.querySelector(".card:not([hidden])")?.click();
        }
        if (event.key === "Escape") {
          search.value = "";
          updateResults();
        }
      });
      updateResults();
