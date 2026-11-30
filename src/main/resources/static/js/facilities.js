// Member 2: Reporting-Facility Activity
// Sample data below is a placeholder. Replace FACILITIES and NOTIFICATIONS
// with a fetch() to your Java backend when the API is ready.

// Member 2: Reporting-Facility Activity
if (typeof FACILITIES === 'undefined') {
    var FACILITIES = [
        { ref: "RF-001", name: "Luntian General Hospital", type: "Hospital", ownership: "Public", locality: "Luntian City" },
        { ref: "RF-002", name: "Bayside Medical Center", type: "Hospital", ownership: "Private", locality: "Bayside" },
        { ref: "RF-003", name: "Poblacion Health Center", type: "Health Center", ownership: "Public", locality: "Luntian City" },
        { ref: "RF-004", name: "San Isidro Health Center", type: "Health Center", ownership: "Public", locality: "San Isidro" },
        { ref: "RF-005", name: "Riverside Community Clinic", type: "Health Center", ownership: "Private", locality: "Bayside" }
    ];
}

if (typeof NOTIFICATIONS === 'undefined') {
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

    if (!els.body) return; // page fragment not loaded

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

        // Date validation (both days inclusive)
        if (!els.from.value || !els.to.value) {
            showError("Select both a first and a last case-reporting date.");
            return;
        }
        if (els.from.value > els.to.value) {
            showError("The first date must be on or before the last date.");
            return;
        }

        // 1. Facility selection: type, ownership, locality, search.
        //    Disease and dates do NOT affect which facilities appear.
        const q = els.search.value.trim().toLowerCase();
        const selected = FACILITIES.filter(f =>
            (!els.type.value || f.type === els.type.value) &&
            (!els.ownership.value || f.ownership === els.ownership.value) &&
            (!els.locality.value || f.locality === els.locality.value) &&
            (!q || f.name.toLowerCase().includes(q) || f.ref.toLowerCase().includes(q))
        );

        // 2. Matched notifications: dates (inclusive) and disease.
        const matched = NOTIFICATIONS.filter(n =>
            n.date >= els.from.value && n.date <= els.to.value &&
            (!els.disease.value || n.disease === els.disease.value)
        );

        // 3. One row per selected facility, zeros when nothing matched.
        const rows = selected.map(f => {
            const mine = matched.filter(n => n.facility === f.ref);
            return {
                ...f,
                cases: mine.length,
                patients: new Set(mine.map(n => n.patient)).size
            };
        });

        // 4. Order by facility name, then reference.
        rows.sort((a, b) => a.name.localeCompare(b.name) || a.ref.localeCompare(b.ref));

        render(rows);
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

    runReport();
}

function renderFacilityKpis(rows) {
    const totalFacilities = rows.length;

    const activeFacilities = rows.filter(
        r => (r.facStat || "").toLowerCase() === "active"
    ).length;

    const closedFacilities = rows.filter(
        r => (r.facStat || "").toLowerCase() === "closed"
    ).length;

    const distinctLocalities = new Set(
        rows.map(r => (r.locality || "").trim()).filter(Boolean)
    ).size;

    const totalReportedCases = rows.reduce(
        (sum, r) => sum + (Number(r.reportedCases) || 0),
        0
    );

    let topFacilityName = "—";
    let maxCases = 0;
    for (const r of rows) {
        const cases = Number(r.reportedCases) || 0;
        if (cases > maxCases) {
            maxCases = cases;
            topFacilityName = r.facName || r.facNo || "—";
        }
    }

    document.getElementById("kpi-total-facilities").textContent = totalFacilities.toLocaleString();
    document.getElementById("kpi-active-facilities").textContent = activeFacilities.toLocaleString();
    document.getElementById("kpi-closed-facilities").textContent = closedFacilities.toLocaleString();
    document.getElementById("kpi-localities-count").textContent = distinctLocalities.toLocaleString();
    document.getElementById("kpi-reported-cases").textContent = totalReportedCases.toLocaleString();

    const topEl = document.getElementById("kpi-top-facility");
    topEl.textContent = maxCases > 0 ? topFacilityName : "—";
    topEl.title = maxCases > 0 ? `${topFacilityName} (${maxCases.toLocaleString()} cases)` : "No reported cases";
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initFacilityActivity);
} else {
    initFacilityActivity();
}