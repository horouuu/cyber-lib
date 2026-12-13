      const search = document.getElementById("search");
      const results = document.getElementById("search-results");
      const sections = Array.from(document.querySelectorAll("main section"))
        .filter((section) => section.querySelector("h2"))
        .map((section) => ({
          element: section,
          title: section.querySelector("h2").textContent.trim(),
        }));

      function navigateTo(section) {
        results.hidden = true;
        search.value = "";
        search.blur();
        section.element.scrollIntoView({ behavior: "smooth", block: "start" });
        section.element.classList.remove("highlight");
        void section.element.offsetWidth;
        section.element.classList.add("highlight");
      }

      function updateResults() {
        const query = search.value.trim().toLowerCase();
        results.replaceChildren();
        if (!query) {
          results.hidden = true;
          return;
        }
        const matches = sections.filter((section) =>
          section.title.toLowerCase().includes(query),
        );
        for (const section of matches) {
          const button = document.createElement("button");
          button.type = "button";
          button.className = "search-result";
          button.textContent = section.title;
          button.addEventListener("click", () => navigateTo(section));
          results.appendChild(button);
        }
        if (!matches.length) {
          const empty = document.createElement("div");
          empty.className = "search-empty";
          empty.textContent = "No matching sections";
          results.appendChild(empty);
        }
        results.hidden = false;
      }

      search.addEventListener("input", updateResults);
      search.addEventListener("focus", updateResults);
      search.addEventListener("keydown", (event) => {
        if (event.key === "Enter" && !results.hidden) {
          event.preventDefault();
          results.querySelector(".search-result")?.click();
        }
        if (event.key === "Escape") {
          results.hidden = true;
          search.blur();
        }
      });
      document.addEventListener("click", (event) => {
        if (!event.target.closest(".search-container")) {
          results.hidden = true;
        }
      });
