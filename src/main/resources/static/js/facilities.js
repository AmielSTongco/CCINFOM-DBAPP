    (function () {
        const API_BASE = "/api/facility";

        let typeChartInstance = null;
        let statusChartInstance = null;

        // Panel layout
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

        // Type-specific information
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

        // Graphs
        const STATUS_COLORS = {
            Active: "#16a34a",
            Suspended: "#d97706",
            Closed: "#dc2626"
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

            function renderFacilityCharts(summaryByTypeRows = [], statusCountRows = []) {
                const barCanvas = document.getElementById("facilityTypeStatusChart");
                const pieCanvas = document.getElementById("facilityOverallStatusChart");
                if (!barCanvas || !pieCanvas) return;
                if (typeof Chart === "undefined") {
                    throw new Error("Chart.js is not available.");
                }

                // 1. Clustered Bar Chart (per fac_type: Active, Suspended, Closed)
                const typeLabels = summaryByTypeRows.map(r => r.fac_type ?? "Unknown");
                const activeData = summaryByTypeRows.map(r => Number(r.ActiveCount ?? 0));
                const suspendedData = summaryByTypeRows.map(r => Number(r.SuspendedCount ?? 0));
                const closedData = summaryByTypeRows.map(r => Number(r.ClosedCount ?? 0));

                if (typeChartInstance) {
                    typeChartInstance.destroy();
                }

                typeChartInstance = new Chart(barCanvas.getContext("2d"), {
                    type: "bar",
                    data: {
                        labels: typeLabels,
                        datasets: [
                            {
                                label: "Active",
                                data: activeData,
                                backgroundColor: STATUS_COLORS.Active,
                                borderRadius: 4
                            },
                            {
                                label: "Suspended",
                                data: suspendedData,
                                backgroundColor: STATUS_COLORS.Suspended,
                                borderRadius: 4
                            },
                            {
                                label: "Closed",
                                data: closedData,
                                backgroundColor: STATUS_COLORS.Closed,
                                borderRadius: 4
                            }
                        ]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        interaction: { mode: "index", intersect: false },
                        scales: {
                            x: { grid: { display: false } },
                            y: {
                                beginAtZero: true,
                                ticks: { precision: 0 }
                            }
                        },
                        plugins: {
                            legend: { position: "top" }
                        }
                    }
                });

                // 2. Overall Pie Chart (from getFacilityStatusCounts())
                const statusLabels = statusCountRows.map(r => r.fac_stat ?? "Unknown");
                const statusValues = statusCountRows.map(r => Number(r.FacilityCount ?? 0));
                const pieColors = statusLabels.map(
                    status => STATUS_COLORS[status] ?? "#366b91"
                );

                if (statusChartInstance) {
                    statusChartInstance.destroy();
                }

                statusChartInstance = new Chart(pieCanvas.getContext("2d"), {
                    type: "pie",
                    data: {
                        labels: statusLabels,
                        datasets: [
                            {
                                data: statusValues,
                                backgroundColor: pieColors,
                                borderColor: "#ffffff",
                                borderWidth: 2
                            }
                        ]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: {
                            legend: { position: "right" }
                        }
                    }
                });
            }

            function initFacilityMap() {
                const mapElement = document.getElementById("map");
                if (!mapElement) return;
                if (typeof L === "undefined") {
                    console.error("Leaflet is not available; the facility map cannot be initialized.");
                    return;
                }

                const map = L.map(mapElement, {
                    zoomControl: false,
                    dragging: false,
                    scrollWheelZoom: false,
                    doubleClickZoom: false,
                    touchZoom: false,
                    boxZoom: false,
                    keyboard: false
                });

                const cases = {
                    "Caloocan": 125,
                    "Las Piñas": 80,
                    "Makati": 220,
                    "Malabon": 50,
                    "Mandaluyong": 130,
                    "Manila": 450,
                    "Marikina": 120,
                    "Muntinlupa": 75,
                    "Navotas": 40,
                    "Parañaque": 150,
                    "Pasay": 180,
                    "Pasig": 250,
                    "Pateros": 15,
                    "Quezon City": 500,
                    "San Juan": 60,
                    "Taguig": 300,
                    "Valenzuela": 190
                };

                function getCityName(feature) {
                    return String(feature.properties?.adm3_en ?? "")
                        .trim()
                        .replace(/^City of /i, "")
                        .replace(/ City$/i, "")
                        .replace(/^Municipality of /i, "")
                        .replace(/^Quezon$/i, "Quezon City")
                        .trim();
                }

                function getColor(count) {
                    if (count > 400) return "#800026";
                    if (count > 300) return "#BD0026";
                    if (count > 200) return "#E31A1C";
                    if (count > 100) return "#FC4E2A";
                    if (count > 50) return "#FD8D3C";
                    if (count > 0) return "#FEB24C";
                    return "#FFEDA0";
                }

                fetch("/ncr.geojson")
                    .then(response => {
                        if (!response.ok) {
                            throw new Error(`Failed to load NCR GeoJSON (${response.status}).`);
                        }
                        return response.json();
                    })
                    .then(data => {
                        if (!mapElement.isConnected) {
                            map.remove();
                            return;
                        }

                        const ncrLayer = L.geoJSON(data, {
                            style: feature => ({
                                fillColor: getColor(cases[getCityName(feature)] ?? 0),
                                fillOpacity: 1,
                                color: "#ffffff",
                                weight: 1.5
                            }),
                            onEachFeature: (feature, layer) => {
                                const city = getCityName(feature);
                                const count = cases[city] ?? 0;
                                layer.bindTooltip(`${city}: ${count.toLocaleString()} cases`, {
                                    sticky: true,
                                    direction: "top",
                                    opacity: 1,
                                    interactive: false
                                });
                                layer.on({
                                    mouseover: () => layer.setStyle({ fillOpacity: 0.75, weight: 2 }),
                                    mouseout: () => ncrLayer.resetStyle(layer)
                                });
                            }
                        }).addTo(map);

                        function fitMap() {
                            if (!mapElement.isConnected) return;
                            map.invalidateSize({ animate: false, pan: false });
                            const bounds = ncrLayer.getBounds();
                            const size = map.getSize();
                            if (bounds.isValid() && size.x > 40 && size.y > 40) {
                                map.fitBounds(bounds, { padding: [20, 20], animate: false });
                            }
                        }

                        requestAnimationFrame(fitMap);

                        const resizeObserver = new ResizeObserver(() => {
                            if (!mapElement.isConnected) {
                                resizeObserver.disconnect();
                                map.remove();
                                return;
                            }
                            fitMap();
                        });
                        resizeObserver.observe(mapElement);
                    })
                    .catch(error => {
                        console.error("Failed to initialize facility map:", error);
                        if (mapElement.isConnected) map.remove();
                    });
            }

            async function loadFacilityCharts() {
                const chartError = document.getElementById("facility-chart-error");
                try {
                    const [summaryByTypeRows, statusCountRows] = await Promise.all([
                        apiGet("/summary-by-type"),
                        apiGet("/status-counts")
                    ]);
                    renderFacilityCharts(summaryByTypeRows, statusCountRows);
                    if (chartError) chartError.hidden = true;
                } catch (err) {
                    console.error("Failed to load facility charts:", err);
                    if (chartError) {
                        chartError.textContent = "Could not load facility charts. Please try again.";
                        chartError.hidden = false;
                    }
                }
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
            loadFacilityCharts();
            initFacilityMap();
        }

        if (document.readyState === "loading") {
            document.addEventListener("DOMContentLoaded", init);
        } else {
            init();
        }
    })();