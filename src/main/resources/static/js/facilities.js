(function () {
    const API_BASE = "/api/facility";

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

    function aggregateCityCaseRows(cityRows) {
        const totals = {};

        for (const row of cityRows) {
            const city = normalizeNcrCityName(row.cityName ?? row.locality);
            if (!city) continue;

            if (!totals[city]) {
                totals[city] = { cases: 0, facilities: 0 };
            }
            const caseCount = Number(row.caseCount ?? row.reportedCases ?? row.cases) || 0;
            const facCount = Number(row.facilities) || 0;
            totals[city].cases += caseCount;
            totals[city].facilities += facCount;
        }

        return totals;
    }

    function formatCityTooltip(city, stats) {
        const caseLabel = stats.cases === 1 ? "case" : "cases";
        if (stats.facilities > 0) {
            const facLabel = stats.facilities === 1 ? "facility" : "facilities";
            return `${city}: ${stats.cases.toLocaleString()} ${caseLabel} (${stats.facilities.toLocaleString()} ${facLabel})`;
        }
        return `${city}: ${stats.cases.toLocaleString()} ${caseLabel}`;
    }

    function updateMem2Map(cityRows) {
        facilitiesMapState.cityStats = aggregateCityCaseRows(cityRows);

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

    function initMem2Map(initialCityRows = []) {
        const mapElement = document.getElementById("map");

        if (!mapElement) {
            return;
        }

        if (facilitiesMapState.map) {
            updateMem2Map(initialCityRows);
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
        facilitiesMapState.cityStats = aggregateCityCaseRows(initialCityRows);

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

    async function apiGet(path, params = {}) {
        const url = new URL(`${API_BASE}${path}`, window.location.origin);
        Object.entries(params).forEach(([key, val]) => {
            if (val !== undefined && val !== null && String(val).trim() !== "") {
                url.searchParams.set(key, String(val).trim());
            }
        });

        const response = await fetch(url.toString());
        if (!response.ok) {
            let message = `Request failed (${response.status})`;
            try {
                const errBody = await response.json();
                if (errBody && errBody.message) {
                    message = errBody.message;
                }
            } catch (_) {
                // ignore non-JSON error body
            }
            alert(message);
            throw new Error(message);
        }

        return response.json();
    }

    function renderFacilityKpis(kpiData) {
        const totalFacilities = Number(kpiData.totalFacilities) || 0;
        const activeFacilities = Number(kpiData.activeFacilities) || 0;
        const closedFacilities = Number(kpiData.closedFacilities) || 0;
        const localitiesRepresented = Number(kpiData.localitiesRepresented) || 0;
        const totalReportedCases = Number(kpiData.totalReportedCases) || 0;
        const topFacilityName = kpiData.mostActiveFacility || "—";
        const topFacilityCases = Number(kpiData.mostActiveFacilityCases) || 0;

        setTextIfExists("kpi-total-facilities", totalFacilities.toLocaleString());
        setTextIfExists("kpi-active-facilities", activeFacilities.toLocaleString());
        setTextIfExists("kpi-closed-facilities", closedFacilities.toLocaleString());
        setTextIfExists("kpi-localities-count", localitiesRepresented.toLocaleString());
        setTextIfExists("kpi-reported-cases", totalReportedCases.toLocaleString());

        const topEl = document.getElementById("kpi-top-facility");
        if (topEl) {
            topEl.textContent = topFacilityCases > 0 ? topFacilityName : "—";
            topEl.title = topFacilityCases > 0
                ? `${topFacilityName} (${topFacilityCases.toLocaleString()} cases)`
                : "No reported cases";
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
            count: document.getElementById("facility-count"),
            localityBody: document.getElementById("locality-report-body"),
            localityEmpty: document.getElementById("locality-report-empty")
        };

        if (!els.body) return Promise.resolve([]);

        const defaults = {
            from: els.from ? els.from.value : "",
            to: els.to ? els.to.value : ""
        };

        function fillSelect(select, values) {
            if (!select || !Array.isArray(values)) return;
            [...new Set(values.filter(Boolean))].sort().forEach(v => {
                const opt = document.createElement("option");
                opt.value = v;
                opt.textContent = v;
                select.appendChild(opt);
            });
        }

        function showError(msg) {
            if (!els.error) return;
            els.error.textContent = msg;
            els.error.hidden = false;
        }

        function currentParams() {
            return {
                dateFrom: els.from ? els.from.value : "",
                dateTo: els.to ? els.to.value : "",
                type: els.type ? els.type.value : "",
                ownership: els.ownership ? els.ownership.value : "",
                locality: els.locality ? els.locality.value : "",
                disease: els.disease ? els.disease.value : "",
                search: els.search ? els.search.value.trim() : ""
            };
        }

        function renderActivityTable(rows) {
            els.body.innerHTML = "";
            if (els.empty) {
                els.empty.hidden = rows.length > 0;
            }
            if (els.count) {
                els.count.textContent = rows.length
                    ? rows.length + (rows.length === 1 ? " facility shown" : " facilities shown")
                    : "";
            }

            rows.forEach(r => {
                const ref = r.facNo ?? r.ref ?? "";
                const name = r.facName ?? r.name ?? "";
                const type = r.facType ?? r.type ?? "";
                const owner = r.owner ?? r.ownership ?? "";
                const locality = r.locality ?? "";
                const cases = Number(r.reportedCases ?? r.cases) || 0;
                const patients = Number(r.distinctPatients ?? r.patients) || 0;

                const tr = document.createElement("tr");
                const cells = [ref, name, type, owner, locality, cases, patients];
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

        function renderLocalityReport(rows) {
            if (!els.localityBody) return;
            els.localityBody.innerHTML = "";
            if (els.localityEmpty) {
                els.localityEmpty.hidden = rows.length > 0;
            }

            rows.forEach(r => {
                const locality = r.locality ?? r.cityName ?? "";
                const facilities = Number(r.facilities) || 0;
                const reportedCases = Number(r.reportedCases) || 0;
                const distinctPatients = Number(r.distinctPatients) || 0;
                const admissions = Number(r.admissions) || 0;
                const followups = Number(r.followups) || 0;
                const labTests = Number(r.labTests) || 0;

                const tr = document.createElement("tr");
                const cells = [
                    locality,
                    facilities,
                    reportedCases,
                    distinctPatients,
                    admissions,
                    followups,
                    labTests
                ];
                cells.forEach((value, i) => {
                    const td = document.createElement("td");
                    td.textContent = value;
                    if (i >= 1) {
                        td.classList.add("num");
                        if (value === 0) td.classList.add("zero");
                    }
                    tr.appendChild(td);
                });
                els.localityBody.appendChild(tr);
            });
        }

        async function loadFilterOptions() {
            try {
                const all = await apiGet("");
                fillSelect(els.type, all.map(f => f.facType));
                fillSelect(els.ownership, all.map(f => f.owner));
            } catch (err) {
                console.error("Failed to load filter options:", err);
            }
        }

        async function runReport() {
            if (els.error) els.error.hidden = true;

            const params = currentParams();

            try {
                // Backend params: facType, owner, locality, facStat
                const facilities = await apiGet("", {
                    facType: params.type,
                    owner: params.ownership,
                    locality: params.locality
                });

                // The backend has no text search, so filter client-side
                const q = params.search.toLowerCase();
                const filtered = (facilities || []).filter(f =>
                    !q ||
                    String(f.facName ?? "").toLowerCase().includes(q) ||
                    String(f.facNo ?? "").toLowerCase().includes(q)
                );

                const rows = filtered
                    .map(f => ({
                        facNo: f.facNo,
                        facName: f.facName,
                        facType: f.facType,
                        owner: f.owner,
                        locality: "",          // not in the Facility model yet
                        reportedCases: 0,      // no backing data yet
                        distinctPatients: 0
                    }))
                    .sort((a, b) =>
                        String(a.facName).localeCompare(String(b.facName)) ||
                        String(a.facNo).localeCompare(String(b.facNo)));

                renderActivityTable(rows);

                setTextIfExists("kpi-total-facilities", filtered.length.toLocaleString());
                setTextIfExists("kpi-active-facilities",
                    filtered.filter(f => f.facStat === "Active").length.toLocaleString());
                setTextIfExists("kpi-closed-facilities",
                    filtered.filter(f => f.facStat === "Closed").length.toLocaleString());

                updateMem2Map([]);
                renderLocalityReport([]);
                return [];
            } catch (err) {
                console.error("Failed to load facility dashboard data:", err);
                return [];
            }
        }

        if (els.apply) {
            els.apply.addEventListener("click", runReport);
        }
        if (els.search) {
            els.search.addEventListener("keydown", e => {
                if (e.key === "Enter") runReport();
            });
        }
        if (els.reset) {
            els.reset.addEventListener("click", () => {
                if (els.from) els.from.value = defaults.from;
                if (els.to) els.to.value = defaults.to;
                [els.type, els.ownership, els.locality, els.disease].forEach(s => {
                    if (s) s.value = "";
                });
                if (els.search) els.search.value = "";
                runReport();
            });
        }

        loadFilterOptions();
        return runReport();
    }

    async function boot() {
        const initialCityRows = await initFacilityActivity();
        initMem2Map(initialCityRows || []);
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", boot);
    } else {
        boot();
    }
})();