(function () {
    const API_BASE = "/api/facility";

    // Panel layout: each section lists [label, key] pairs
    const PANEL_SECTIONS = [
        {
            title: "General information",
            fields: [
                ["Reference", "facNo"],
                ["Name", "facName"],
                ["Facility type", "facType"],
                ["Ownership", "owner"]
            ]
        },
        {
            title: "Location information",
            fields: [
                ["Municipality / City", "locality"],
                ["Location ID", "locationId"]
            ]
        },
        {
            title: "Contact information",
            fields: [
                ["Contact person", "contact"],
                ["Phone", "phone"]
            ]
        },
        {
            title: "Registration information",
            fields: [
                ["Registration date", "regDate", "date"]
            ]
        }
    ];

    // Anything the API returns beyond these keys is shown under "Type-specific information"
    const TYPE_SPECIFIC = {
        Hospital: [
            ["Bed count", "bedCount", "number"],
            ["Emergency services", "emergSvc", "yesno"]
        ],
        HealthCenter: [
            ["Catchment population", "catchPop", "number"],
            ["RHU number", "rhuNo"]
        ],
        Laboratory: [
            ["Laboratory license", "labLic"],
            ["Biosafety level", "biosafe"]
        ]
    };  

    async function apiGet(path, params = {}) {
        const url = new URL(`${API_BASE}${path}`, window.location.origin);
        Object.entries(params).forEach(([key, val]) => {
            if (val !== undefined && val !== null && String(val).trim() !== "") {
                url.searchParams.set(key, String(val).trim());
            }
        });

        const response = await fetch(url.toString());
        if (!response.ok) {
            throw new Error(`Request failed (${response.status})`);
        }
        return response.json();
    }

    function isBlank(v) {
        return v === null || v === undefined || v === "";
    }

    function formatDate(v) {
        if (isBlank(v)) return "";
        // Jackson sends LocalDate as "YYYY-MM-DD", or [y, m, d] if timestamps are enabled
        let y, m, d;
        if (Array.isArray(v)) {
            [y, m, d] = v;
        } else {
            [y, m, d] = String(v).slice(0, 10).split("-").map(Number);
        }
        if (!y || !m || !d) return String(v);
        return new Date(y, m - 1, d).toLocaleDateString(undefined, {
            year: "numeric", month: "long", day: "numeric"
        });
    }

    function formatTypeValue(value, kind) {
        if (isBlank(value)) return "";
        if (kind === "number" && !isNaN(Number(value))) {
            return Number(value).toLocaleString();
        }
        if (kind === "yesno") {
            const v = String(value).trim().toLowerCase();
            if (["1", "true", "y", "yes"].includes(v)) return "Yes";
            if (["0", "false", "n", "no"].includes(v)) return "No";
        }
        return value;
    }

    function init() {
        const els = {
            search: document.getElementById("facility-search"),
            type: document.getElementById("filter-type"),
            ownership: document.getElementById("filter-ownership"),
            locality: document.getElementById("filter-locality"),
            status: document.getElementById("filter-status"),
            apply: document.getElementById("apply-btn"),
            reset: document.getElementById("reset-btn"),
            error: document.getElementById("filter-error"),
            body: document.getElementById("facility-body"),
            empty: document.getElementById("facility-empty"),
            count: document.getElementById("facility-count"),
            layout: document.getElementById("facility-layout"),
            panel: document.getElementById("facility-panel"),
            panelRef: document.getElementById("panel-ref"),
            panelTitle: document.getElementById("facility-panel-title"),
            panelBody: document.getElementById("panel-body"),
            panelClose: document.getElementById("panel-close")
        };

        if (!els.body) return;

        let selectedFacNo = null;
        let lastClickedRow = null;

        /* ---------- helpers ---------- */

        function showError(msg) {
            if (!els.error) return;
            els.error.textContent = msg;
            els.error.hidden = !msg;
        }

        function fillSelect(select, values) {
            if (!select) return;
            [...new Set(values.filter(Boolean))].sort().forEach(v => {
                const opt = document.createElement("option");
                opt.value = v;
                opt.textContent = v;
                select.appendChild(opt);
            });
        }

        function hasActiveFilters() {
            return Boolean(
                (els.search && els.search.value.trim()) ||
                (els.type && els.type.value) ||
                (els.ownership && els.ownership.value) ||
                (els.locality && els.locality.value) ||
                (els.status && els.status.value)
            );
        }

        function showEmptyMessage(show, message) {
            if (!els.empty) return;
            els.empty.textContent = message || "";
            els.empty.hidden = !show;
        }

        /* ---------- kpi ---------- */
        function renderKpis(rows) {
            const set = (id, value) => {
                const el = document.getElementById(id);
                if (el) el.textContent = value;
            };

            const total = rows.length;
            const active = rows.filter(f => f.facStat === "Active").length;
            const closed = rows.filter(f => f.facStat === "Closed").length;
            const localities = new Set(rows.map(f => f.locality).filter(Boolean)).size;

            set("kpi-total-facilities", total.toLocaleString());
            set("kpi-active-facilities", active.toLocaleString());
            set("kpi-closed-facilities", closed.toLocaleString());
            set("kpi-localities-count", localities.toLocaleString());
            // Total reported cases and most active facility need case data (see below)
        }

        /* ---------- detail panel ---------- */

        function buildSection(title, contentNode) {
            const section = document.createElement("section");
            section.className = "panel-section";
            const h = document.createElement("h4");
            h.textContent = title;
            section.append(h, contentNode);
            return section;
        }

        function buildDl(pairs) {
            const dl = document.createElement("dl");
            pairs.forEach(([label, value]) => {
                const dt = document.createElement("dt");
                dt.textContent = label;
                const dd = document.createElement("dd");
                dd.textContent = isBlank(value) ? "—" : value;
                dl.append(dt, dd);
            });
            return dl;
        }

        function renderPanel(f) {
            els.panelRef.textContent = f.facNo ? `Facility ${f.facNo}` : "Facility";
            els.panelTitle.textContent = f.facName || "Facility details";
            els.panelBody.innerHTML = "";

            // General, location, contact, registration
            PANEL_SECTIONS.forEach(({ title, fields }) => {
                const pairs = fields.map(([label, key, kind]) => [
                    label,
                    kind === "date" ? formatDate(f[key]) : f[key]
                ]);
                els.panelBody.appendChild(buildSection(title, buildDl(pairs)));
            });

            // Type-specific
            const fields = TYPE_SPECIFIC[f.facType];
            let typeContent;
            if (fields) {
                typeContent = buildDl(fields.map(([label, key, kind]) => [
                    label,
                    formatTypeValue(f[key], kind)
                ]));
            } else {
                typeContent = document.createElement("p");
                typeContent.className = "panel-note";
                typeContent.textContent = "No type-specific details for this facility type.";
            }
            els.panelBody.appendChild(buildSection("Type-specific information", typeContent));

            // Current status
            const badge = document.createElement("span");
            badge.className = "status-badge";
            if (f.facStat) {
                badge.classList.add("status-" + String(f.facStat).toLowerCase().replace(/\s+/g, "-"));
            }
            badge.textContent = f.facStat || "—";
            els.panelBody.appendChild(buildSection("Current facility status", badge));
        }

        function openPanel() {
            els.layout.classList.add("panel-open");
            els.panel.setAttribute("aria-hidden", "false");
        }

        function closePanel() {
            els.layout.classList.remove("panel-open");
            els.panel.setAttribute("aria-hidden", "true");
            els.body.querySelectorAll("tr.selected")
                .forEach(r => r.classList.remove("selected"));
            selectedFacNo = null;

            // Return focus to the row that opened the panel, if it's still on screen
            if (lastClickedRow && lastClickedRow.isConnected) lastClickedRow.focus();
            lastClickedRow = null;
        }

        async function selectFacility(row, tr) {
            selectedFacNo = row.facNo;
            lastClickedRow = tr;
            els.body.querySelectorAll("tr.selected")
                .forEach(r => r.classList.remove("selected"));
            tr.classList.add("selected");

            try {
                showError("");
                const saved = await apiGet(`/${encodeURIComponent(row.facNo)}`);

                // the user may have closed the panel or picked another row while loading
                if (selectedFacNo !== row.facNo)
                    return;

                if (!saved) {
                    showError(`No saved record found for facility ${row.facNo}.`);
                    closePanel();
                    return;
                }

                renderPanel({ locality: row.locality, ...saved });
                openPanel();
            } catch (err) {
                console.error("Failed to load facility details:", err);
                showError("Could not load the facility's saved details. Please try again.");
                closePanel();
            }
        }

        /* ---------- table ---------- */

        function renderTable(rows) {
            els.body.innerHTML = "";

            if (els.count) {
                els.count.textContent = rows.length
                    ? `${rows.length} ${rows.length === 1 ? "facility" : "facilities"} shown`
                    : "";
            }

            // Close the panel if its facility is no longer in the results
            if (selectedFacNo && !rows.some(r => r.facNo === selectedFacNo)) {
                closePanel();
            }

            if (rows.length === 0) {
                showEmptyMessage(
                    true,
                    hasActiveFilters()
                        ? "No facilities match your search or filters. Check the reference or name, or reset the filters."
                        : "No facilities have been registered yet."
                );
                return;
            }
            showEmptyMessage(false);

            rows.forEach(r => {
                const tr = document.createElement("tr");
                tr.tabIndex = 0;
                if (r.facStat === "Closed")
                    tr.classList.add("closed");

                if (r.facNo === selectedFacNo) {
                    tr.classList.add("selected");
                    lastClickedRow = tr;
                }

                [r.facNo, r.facName, r.facType, r.owner, r.locality, r.facStat].forEach(value => {
                    const td = document.createElement("td");
                    td.textContent = value ?? "";
                    tr.appendChild(td);
                });

                tr.addEventListener("click", () => selectFacility(r, tr));
                tr.addEventListener("keydown", e => {
                    if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        selectFacility(r, tr);
                    }
                });

                els.body.appendChild(tr);
            });
        }

        /* ---------- data loading ---------- */

        async function loadFilterOptions() {
            try {
                const all = await apiGet("");
                fillSelect(els.type, all.map(f => f.facType));
                fillSelect(els.ownership, all.map(f => f.owner));
                fillSelect(els.status, all.map(f => f.facStat));
            } catch (err) {
                console.error("Failed to load filter options:", err);
            }
        }

        async function runSearch() {
            showError("");

            try {
                const facilities = await apiGet("", {
                    facType: els.type ? els.type.value : "",
                    owner: els.ownership ? els.ownership.value : "",
                    locality: els.locality ? els.locality.value : "",
                    facStat: els.status ? els.status.value : ""
                });

                const q = els.search ? els.search.value.trim().toLowerCase() : "";
                const filtered = (facilities || []).filter(f =>
                    !q ||
                    String(f.facNo ?? "").toLowerCase().includes(q) ||
                    String(f.facName ?? "").toLowerCase().includes(q)
                );

                // sort by name, then reference
                filtered.sort((a, b) =>
                    String(a.facName ?? "").localeCompare(String(b.facName ?? "")) ||
                    String(a.facNo ?? "").localeCompare(String(b.facNo ?? "")));

                renderKpis(filtered);
                renderTable(filtered);
            } catch (err) {
                console.error("Failed to load facilities:", err);
                els.body.innerHTML = "";
                if (els.count) els.count.textContent = "";
                showEmptyMessage(false);
                showError("Could not load facilities. Please try again.");
            }
        }

        /* ---------- events ---------- */

        if (els.apply) els.apply.addEventListener("click", runSearch);

        if (els.search) {
            els.search.addEventListener("keydown", e => {
                if (e.key === "Enter") runSearch();
            });
        }

        [els.type, els.ownership, els.locality, els.status].forEach(s => {
            if (s) s.addEventListener("change", runSearch);
        });

        if (els.reset) {
            els.reset.addEventListener("click", () => {
                if (els.search) els.search.value = "";
                [els.type, els.ownership, els.locality, els.status].forEach(s => {
                    if (s) s.value = "";
                });
                closePanel();
                runSearch();
            });
        }

        if (els.panelClose) els.panelClose.addEventListener("click", closePanel);

        document.addEventListener("keydown", e => {
            if (e.key === "Escape" && els.layout.classList.contains("panel-open")) {
                closePanel();
            }
        });

        loadFilterOptions();
        runSearch();
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
    } else {
        init();
    }
})();