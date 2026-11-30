(function () {
    if (typeof FACILITIES === "undefined") {
        // dummy data
        var FACILITIES = [
            { ref: "RF-001", name: "Luntian General Hospital", type: "Hospital", ownership: "Public", locality: "Manila City", status: "Active" },
            { ref: "RF-002", name: "Bayside Medical Center", type: "Hospital", ownership: "Private", locality: "Quezon City", status: "Active" },
            { ref: "RF-003", name: "Poblacion Health Center", type: "Health Center", ownership: "Public", locality: "Manila City", status: "Active" },
            { ref: "RF-004", name: "San Isidro Health Center", type: "Health Center", ownership: "Public", locality: "Pasig City", status: "Closed" },
            { ref: "RF-005", name: "Riverside Community Clinic", type: "Health Center", ownership: "Private", locality: "Quezon City", status: "Active" }
        ];
    }

    if (typeof NOTIFICATIONS === "undefined") {
        var NOTIFICATIONS = [
            { facility: "RF-001", patient: "P-01", disease: "Dengue", date: "2026-03-04" },
            { facility: "RF-001", patient: "P-01", disease: "Dengue", date: "2026-05-12" },
            { facility: "RF-001", patient: "P-02", disease: "Measles", date: "2026-04-20" },
            { facility: "RF-002", patient: "P-03", disease: "Dengue", date: "2026-06-01" },
            { facility: "RF-003", patient: "P-04", disease: "Cholera", date: "2026-07-15" },
            { facility: "RF-003", patient: "P-05", disease: "Dengue", date: "2026-08-02" },
            { facility: "RF-004", patient: "P-06", disease: "Measles", date: "2026-02-11" }
        ];
    }

    window.facilitiesMapState = window.facilitiesMapState || {
        map: null,
        ncrLayer: null,
        cityStats: {}
    };
    const facilitiesMapState = window.facilitiesMapState;

    function normalizeNcrCityName(rawName) {
        return String(rawName ?? "")
            .trim()
            .replace(/^City of /i, "")
            .replace(/ City$/i, "")
            .replace(/^Municipality of /i, "")
            .replace(/^Quezon$/i, "Quezon City")
            .trim();
    }

    function getFacilityMapColor(count) {
        if (count > 400) return "#800026";
        if (count > 300) return "#BD0026";
        if (count > 200) return "#E31A1C";
        if (count > 100) return "#FC4E2A";
        if (count > 50)  return "#FD8D3C";
        if (count > 0)   return "#FEB24C";
        return "#FFEDA0";
    }

    function aggregateFacilityRowsByCity(facilityRows) {
        const totals = {};

        for (const row of facilityRows) {
            const city = normalizeNcrCityName(row.locality);
            if (!city) continue;

            if (!totals[city]) {
                totals[city] = { cases: 0, facilities: 0 };
            }
            const caseCount = Number(row.cases ?? row.reportedCases) || 0;
            totals[city].cases += caseCount;
            totals[city].facilities += 1;
        }

        return totals;
    }

    function formatCityTooltip(city, stats) {
        const caseLabel = stats.cases === 1 ? "case" : "cases";
        const facLabel = stats.facilities === 1 ? "facility" : "facilities";
        return `${city}: ${stats.cases.toLocaleString()} ${caseLabel} (${stats.facilities.toLocaleString()} ${facLabel})`;
    }

    function updateMem2Map(facilityRows) {
        facilitiesMapState.cityStats = aggregateFacilityRowsByCity(facilityRows);

        const ncrLayer = facilitiesMapState.ncrLayer;
        if (!ncrLayer) return;

        ncrLayer.eachLayer(layer => {
            const city = normalizeNcrCityName(layer.feature?.properties?.adm3_en);
            const stats = facilitiesMapState.cityStats[city] ?? { cases: 0, facilities: 0 };

            layer.setStyle({
                fillColor: getFacilityMapColor(stats.cases),
                fillOpacity: 1,
                color: "#ffffff",
                weight: 1.5
            });

            layer.setTooltipContent(formatCityTooltip(city, stats));
        });
    }

    function initMem2Map(initialFacilityRows = []) {
        const mapElement = document.getElementById("map");

        if (!mapElement) {
            return;
        }

        if (facilitiesMapState.map) {
            updateMem2Map(initialFacilityRows);
            return;
        }

        const map = L.map(mapElement, {
            zoomControl: false,
            dragging: false,
            scrollWheelZoom: false,
            doubleClickZoom: false,
            touchZoom: false,
            boxZoom: false,
            keyboard: false,
            tapHold: false,
            zoomSnap: 0.1
        });

        facilitiesMapState.map = map;
        facilitiesMapState.cityStats = aggregateFacilityRowsByCity(initialFacilityRows);

        mapElement.removeAttribute("tabindex");
        mapElement.addEventListener("mousedown", event => event.preventDefault());
        mapElement.addEventListener("contextmenu", event => event.preventDefault());

        function getCityNameFromFeature(feature) {
            return normalizeNcrCityName(feature.properties?.adm3_en);
        }

        fetch("ncr.geojson")
            .then(response => {
                if (!response.ok) {
                    throw new Error("Failed to load NCR GeoJSON.");
                }
                return response.json();
            })
            .then(data => {
                if (!mapElement.isConnected) {
                    map.remove();
                    facilitiesMapState.map = null;
                    return;
                }

                const ncrLayer = L.geoJSON(data, {
                    style: function (feature) {
                        const city = getCityNameFromFeature(feature);
                        const count = facilitiesMapState.cityStats[city]?.cases ?? 0;

                        return {
                            fillColor: getFacilityMapColor(count),
                            fillOpacity: 1,
                            color: "#ffffff",
                            weight: 1.5
                        };
                    },
                    onEachFeature: function (feature, layer) {
                        const city = getCityNameFromFeature(feature);
                        const stats = facilitiesMapState.cityStats[city] ?? { cases: 0, facilities: 0 };

                        layer.bindTooltip(formatCityTooltip(city, stats), {
                            sticky: true,
                            direction: "top",
                            opacity: 1,
                            interactive: false
                        });

                        layer.on({
                            mouseover: function () {
                                layer.setStyle({
                                    fillOpacity: 0.75,
                                    color: "#ffffff",
                                    weight: 2
                                });
                                layer.bringToFront();
                            },
                            mouseout: function () {
                                ncrLayer.resetStyle(layer);
                            }
                        });

                        layer.off("click");
                        layer.on("add", function () {
                            const element = layer.getElement();
                            if (element) {
                                element.removeAttribute("tabindex");
                                element.setAttribute("focusable", "false");
                            }
                        });
                    }
                }).addTo(map);

                facilitiesMapState.ncrLayer = ncrLayer;

                function fitMap() {
                    if (!mapElement.isConnected) {
                        return;
                    }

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
                        facilitiesMapState.map = null;
                        facilitiesMapState.ncrLayer = null;
                        return;
                    }
                    fitMap();
                });

                resizeObserver.observe(mapElement);
            })
            .catch(error => {
                console.error("Failed to initialize NCR map:", error);
            });
    }

    function setTextIfExists(id, value) {
        const el = document.getElementById(id);
        if (el) el.textContent = value;
    }

    function renderFacilityKpis(rows) {
        const totalFacilities = rows.length;

        const activeFacilities = rows.filter(
            r => String(r.status ?? r.facStat ?? "").toLowerCase() === "active"
        ).length;

        const closedFacilities = rows.filter(
            r => String(r.status ?? r.facStat ?? "").toLowerCase() === "closed"
        ).length;

        const distinctLocalities = new Set(
            rows.map(r => (r.locality || "").trim()).filter(Boolean)
        ).size;

        const totalReportedCases = rows.reduce(
            (sum, r) => sum + (Number(r.cases ?? r.reportedCases) || 0),
            0
        );

        let topFacilityName = "—";
        let maxCases = 0;
        for (const r of rows) {
            const caseCount = Number(r.cases ?? r.reportedCases) || 0;
            if (caseCount > maxCases) {
                maxCases = caseCount;
                topFacilityName = r.name || r.facName || r.ref || r.facNo || "—";
            }
        }

        setTextIfExists("kpi-total-facilities", totalFacilities.toLocaleString());
        setTextIfExists("kpi-active-facilities", activeFacilities.toLocaleString());
        setTextIfExists("kpi-closed-facilities", closedFacilities.toLocaleString());
        setTextIfExists("kpi-localities-count", distinctLocalities.toLocaleString());
        setTextIfExists("kpi-reported-cases", totalReportedCases.toLocaleString());

        const topEl = document.getElementById("kpi-top-facility");
        if (topEl) {
            topEl.textContent = maxCases > 0 ? topFacilityName : "—";
            topEl.title = maxCases > 0 ? `${topFacilityName} (${maxCases.toLocaleString()} cases)` : "No reported cases";
        }
    }

    function initFacilityActivity() {
        const els = {
            from: document.getElementById("date-from"),
            to: document.getElementById("date-to"),
            type: document.getElementById("filter-type"),
            ownership: document.getElementById("filter-ownership"),
            locality: document.getElementById("filter-locality"),
            disease: document.getElementById("filter-disease"),
            search: document.getElementById("facility-search"),
            apply: document.getElementById("apply-btn"),
            reset: document.getElementById("reset-btn"),
            error: document.getElementById("filter-error"),
            body: document.getElementById("facility-body"),
            empty: document.getElementById("facility-empty"),
            count: document.getElementById("facility-count")
        };

        if (!els.body) return null;

        const defaults = { from: els.from.value, to: els.to.value };

        function fillSelect(select, values) {
            [...new Set(values)].sort().forEach(v => {
                const opt = document.createElement("option");
                opt.value = v;
                opt.textContent = v;
                select.appendChild(opt);
            });
        }

        fillSelect(els.type, FACILITIES.map(f => f.type));
        fillSelect(els.ownership, FACILITIES.map(f => f.ownership));
        fillSelect(els.locality, FACILITIES.map(f => f.locality));
        fillSelect(els.disease, NOTIFICATIONS.map(n => n.disease));

        function showError(msg) {
            els.error.textContent = msg;
            els.error.hidden = false;
        }

        function runReport() {
            els.error.hidden = true;

            if (!els.from.value || !els.to.value) {
                showError("Select both a first and a last case-reporting date.");
                return;
            }
            if (els.from.value > els.to.value) {
                showError("The first date must be on or before the last date.");
                return;
            }

            const q = els.search.value.trim().toLowerCase();
            const selected = FACILITIES.filter(f =>
                (!els.type.value || f.type === els.type.value) &&
                (!els.ownership.value || f.ownership === els.ownership.value) &&
                (!els.locality.value || f.locality === els.locality.value) &&
                (!q || f.name.toLowerCase().includes(q) || f.ref.toLowerCase().includes(q))
            );

            const matched = NOTIFICATIONS.filter(n =>
                n.date >= els.from.value && n.date <= els.to.value &&
                (!els.disease.value || n.disease === els.disease.value)
            );

            const rows = selected.map(f => {
                const mine = matched.filter(n => n.facility === f.ref);
                return {
                    ...f,
                    cases: mine.length,
                    patients: new Set(mine.map(n => n.patient)).size
                };
            });

            rows.sort((a, b) => a.name.localeCompare(b.name) || a.ref.localeCompare(b.ref));

            render(rows);
            renderFacilityKpis(rows);
            updateMem2Map(rows);
            return rows;
        }

        function render(rows) {
            els.body.innerHTML = "";
            els.empty.hidden = rows.length > 0;
            els.count.textContent = rows.length
                ? rows.length + (rows.length === 1 ? " facility shown" : " facilities shown")
                : "";

            rows.forEach(r => {
                const tr = document.createElement("tr");
                const cells = [r.ref, r.name, r.type, r.ownership, r.locality, r.cases, r.patients];
                cells.forEach((value, i) => {
                    const td = document.createElement("td");
                    td.textContent = value;
                    if (i >= 5) {
                        td.classList.add("num");
                        if (value === 0) td.classList.add("zero");
                    }
                    tr.appendChild(td);
                });
                els.body.appendChild(tr);
            });
        }

        els.apply.addEventListener("click", runReport);
        els.search.addEventListener("keydown", e => { if (e.key === "Enter") runReport(); });
        els.reset.addEventListener("click", () => {
            els.from.value = defaults.from;
            els.to.value = defaults.to;
            [els.type, els.ownership, els.locality, els.disease].forEach(s => s.value = "");
            els.search.value = "";
            runReport();
        });

        return runReport();
    }

    function boot() {
        const initialRows = initFacilityActivity() || [];
        initMem2Map(initialRows);
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", boot);
    } else {
        boot();
    }
})();