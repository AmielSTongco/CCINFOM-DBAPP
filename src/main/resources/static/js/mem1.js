    (function () {
        console.log("UPDATED MEM1 JS LOADED");
        // NCR HEATMAP
        async function initMem1Map() {
            const mapElement = document.getElementById("map");

            if(!mapElement) {
                console.error("Map container not found.");
                return;
            }

            // disable map interaction except hovering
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

            mapElement.removeAttribute("tabindex");
            mapElement.addEventListener("mousedown", event => event.preventDefault());
            mapElement.addEventListener("contextmenu", event => event.preventDefault());

            const response = await fetch("/api/patients/confirmed-cases-by-city");

            if(!response.ok) {
                throw new Error("Failed to load confirmed cases.");
            }

            const data = await response.json();

            const cases = Object.fromEntries(
                data.map(city => [city.city_name, Number(city.ConfirmedCases)])
            );

            const totalCases = Object.values(cases).reduce((sum, count) => sum + count, 0);

            function getColor(count) {
                const percentage = totalCases > 0 ? count / totalCases * 100 : 0;

                if(percentage > 20) return "#800026";
                if(percentage > 10) return "#BD0026";
                if(percentage > 5) return "#E31A1C";
                if(percentage > 2.5) return "#FC4E2A";
                if(percentage > 1) return "#FD8D3C";
                if(percentage > 0) return "#FEB24C";
                return "#FFEDA0";
            }

            // normalize city names from geojson
            function getCityName(feature) {
                return String(feature.properties?.adm3_en ?? "").trim().replace(/^City of /i, "").replace(/ City$/i, "").replace(/^Municipality of /i, "").replace(/^Quezon$/i, "Quezon City").trim();
            }

            fetch("ncr.geojson").then(response => {
                if(!response.ok) {
                    throw new Error("Failed to load NCR GeoJSON.");
                }

                return response.json();
            }).then(data => {
                if(!mapElement.isConnected) {
                    map.remove();
                    
                    return;
                }

                const ncrLayer = L.geoJSON(data, {
                    style: function(feature) {
                        const city = getCityName(feature);
                        const count = cases[city] ?? 0;

                        return {
                            fillColor: getColor(count),
                            fillOpacity: 1,
                            color: "#ffffff",
                            weight: 1.5
                        };
                    },
                    onEachFeature: function(feature, layer) {
                        const city = getCityName(feature);
                        const count = cases[city] ?? 0;

                        const percentage = totalCases > 0 ? count / totalCases * 100 : 0;

                        layer.bindTooltip(`${city}: ${count.toLocaleString()} confirmed case/s (${percentage.toFixed(2)}%)`, {
                            sticky: true,
                            direction: "top",
                            opacity: 1,
                            interactive: false
                        });

                        layer.on({
                            mouseover: function() {
                                layer.setStyle({
                                    fillOpacity: 0.75,
                                    color: "#ffffff",
                                    weight: 2
                                });
                                layer.bringToFront();
                            },
                            mouseout: function() {
                                ncrLayer.resetStyle(layer);
                            }
                        });

                        // remove default click and keyboard interaction
                        layer.off("click");
                        layer.on("add", function() {
                            const element = layer.getElement();

                            if(element) {
                                element.removeAttribute("tabindex");
                                element.setAttribute("focusable", "false");
                            }
                        });
                    }
                }).addTo(map);

                function fitMap() {
                    if(!mapElement.isConnected) {
                        return;
                    }

                    map.invalidateSize({ animate: false, pan: false });

                    const bounds = ncrLayer.getBounds();
                    const size = map.getSize();

                    if(bounds.isValid() && size.x > 40 && size.y > 40) {
                        map.fitBounds(bounds, { padding: [20, 20], animate: false });
                    }
                }

                requestAnimationFrame(fitMap);

                // resize map whenever its container changes size
                const resizeObserver = new ResizeObserver(() => {
                    if(!mapElement.isConnected) {
                        resizeObserver.disconnect();
                        map.remove();
                        return;
                    }
                    fitMap();
                });

                resizeObserver.observe(mapElement);
            }).catch(error => {
                console.error("Failed to initialize NCR map:", error);
            });
        }

        // PATIENT RECORDS TABLE
        async function initMem1Table() {

            const response = await fetch("/api/patients");

            if(!response.ok) {
                throw new Error("Failed to load patient records.");
            }

            const data = await response.json();

            console.table(data);
            console.log("Total patients:", data.length);
            console.log("Column names:", Object.keys(data[0] ?? {}));

            function mapPatient(patient) {
                const birthDate = Object.entries(patient).find(([field]) =>
                    ["birth_date", "birthdt", "birthdate"].includes(field.toLowerCase())
                )?.[1] ?? null;

                return {
                    PAT_NO: patient.pat_no,
                    LASTNAME: patient.last_name,
                    FNAME: patient.first_name,
                    MNAME: patient.middle_name,
                    BIRTHDT: birthDate,
                    SEX: patient.sex,
                    REGDATE: patient.reg_date,
                    PHONE: patient.phone,
                    ADDRESS: patient.address,
                    BRGYCODE: patient.brgy_code,
                    BRGYNAME: patient.brgy_name,
                    CITYCODE: patient.city_code,
                    CITYNAME: patient.city_name
                };
            }

            function formatBirthDateForTable(value) {
                if(!value) {
                    return "";
                }

                const dateValue = String(value);
                const date = /^\d{4}-\d{2}-\d{2}$/.test(dateValue)
                    ? new Date(`${dateValue}T00:00:00`)
                    : new Date(dateValue);

                if(Number.isNaN(date.getTime())) {
                    return dateValue;
                }

                const month = String(date.getMonth() + 1).padStart(2, "0");
                const day = String(date.getDate()).padStart(2, "0");
                return `${date.getFullYear()}-${month}-${day}`;
            }

            let patients = data.map(mapPatient);

            const tableBody = document.getElementById("patient-table-body");
            const searchInput = document.getElementById("patient-search");
            const sortSelect = document.getElementById("patient-sort");
            const sortOrderButton = document.getElementById("sort-order");
            const selectAll = document.getElementById("select-all-patients");
            const recordCount = document.getElementById("patient-record-count");
            const tableScroll = document.querySelector(".table-scroll-container");
            const addPatientButton = document.querySelector(".add-patient-button");
            const sexFilter = document.getElementById("patient-filter-sex");
            const cityFilter = document.getElementById("patient-filter-city");
            const barangayFilter = document.getElementById("patient-filter-barangay");
            const ageFilter = document.getElementById("patient-filter-age");
            const resetFiltersButton = document.getElementById("reset-patient-filters");

            const requiredElements = {
                tableBody, searchInput, sortSelect, sortOrderButton,
                selectAll, recordCount, tableScroll, addPatientButton
            };

            const missingElements = Object.entries(requiredElements).filter(([name, element]) => !element).map(([name]) => name);

            if(missingElements.length > 0) {
                console.error("Missing patient table elements:", missingElements);
                return;
            }

            let ascending = true;
            sortSelect.value = "LASTNAME";
            const selectedPatients = new Set();

            const patientColumns = [
                "PAT_NO", "LASTNAME", "FNAME", "MNAME", "BIRTHDT",
                "SEX", "REGDATE", "PHONE", "ADDRESS", "BRGYCODE",
                "BRGYNAME", "CITYCODE", "CITYNAME"
            ];

            // PATIENT TABLE FILTERS
            function populateCityFilters() {
                const cities = new Map();

                patients.forEach(patient => {
                    if(patient.CITYCODE && patient.CITYNAME) {
                        cities.set(String(patient.CITYCODE), patient.CITYNAME);
                    }
                });

                cityFilter.replaceChildren(new Option("All Cities", ""));

                [...cities.entries()].sort((a, b) => a[1].localeCompare(b[1])).forEach(([code, name]) => {
                    cityFilter.add(new Option(name, code));
                });
            }

            function populateBarangayFilters() {
                const selectedCity = cityFilter.value;
                const barangays = new Map();

                patients.forEach(patient => {
                    if(selectedCity && String(patient.CITYCODE) !== selectedCity) {
                        return;
                    }
                    if(!patient.BRGYCODE || !patient.BRGYNAME) {
                        return;
                    }

                    // barangay codes may be repeated across cities
                    const key = JSON.stringify([String(patient.CITYCODE), String(patient.BRGYCODE)]);
                    const label = selectedCity ? patient.BRGYNAME : `${patient.BRGYNAME}, ${patient.CITYNAME}`;

                    barangays.set(key, label);
                });

                barangayFilter.replaceChildren(new Option("All Barangays", ""));

                [...barangays.entries()].sort((a, b) => a[1].localeCompare(b[1], undefined, { numeric: true })).forEach(([code, name]) => {
                    barangayFilter.add(new Option(name, code));
                });
            }

            function updateFilterAppearance() {
                [sexFilter, cityFilter, barangayFilter, ageFilter].forEach(filter => {
                    filter.classList.toggle("active-filter", filter.value !== "");
                });
            }

            function matchesPatientFilters(patient) {
                if(sexFilter.value && patient.SEX !== sexFilter.value) {
                    return false;
                }
                if(cityFilter.value && String(patient.CITYCODE) !== cityFilter.value) {
                    return false;
                }

                const barangayKey = JSON.stringify([String(patient.CITYCODE), String(patient.BRGYCODE)]);

                if(barangayFilter.value && barangayKey !== barangayFilter.value) {
                    return false;
                }
                if(ageFilter.value) {
                    const age = getPatientAge(patient.BIRTHDT);
                    const [minimumAge, maximumAge] = ageFilter.value.split("-").map(Number);

                    if(age === null || age < minimumAge || age > maximumAge) {
                        return false;
                    }
                }

                return true;
            }

            // RENDER PATIENT TABLE
            function renderPatients() {
                const search = searchInput.value.toLowerCase().trim();
                const sortBy = sortSelect.value;

                const filteredPatients = patients.filter(patient => {
                    const matchesSearch = patientColumns.some(column => String(patient[column] ?? "").toLowerCase().includes(search));
                    return matchesSearch && matchesPatientFilters(patient);
                });

                tableBody.replaceChildren();

                // build rows before inserting into the DOM
                const fragment = document.createDocumentFragment();

                filteredPatients.forEach(patient => {
                    const row = document.createElement("tr");
                    const patientNo = String(patient.PAT_NO);
                    row.dataset.patientNo = patientNo;
                    row.tabIndex = 0;
                    row.classList.toggle("detail-selected", activePatient?.PAT_NO === patient.PAT_NO);

                    const selectionCell = row.insertCell();
                    const checkbox = document.createElement("input");

                    checkbox.type = "checkbox";
                    checkbox.className = "patient-checkbox";
                    checkbox.checked = selectedPatients.has(patientNo);
                    checkbox.setAttribute("aria-label", `Select patient ${patientNo}`);

                    selectionCell.appendChild(checkbox);
                    row.classList.toggle("selected", checkbox.checked);

                    patientColumns.forEach(column => {
                        const cell = row.insertCell();
                        cell.textContent = column === "BIRTHDT"
                            ? formatBirthDateForTable(patient[column])
                            : patient[column] ?? "";
                    });

                    const actionsCell = row.insertCell();

                    actionsCell.innerHTML = `
                        <div class = "patient-actions">
                            <button type = "button" class = "patient-action-button view" title = "View patient" aria-label = "View patient">
                                <img src = "icons/view.svg" alt = "">
                            </button>
                            <button type = "button" class = "patient-action-button edit" title = "Edit patient" aria-label = "Edit patient">
                                <img src = "icons/edit.svg" alt = "">
                            </button>
                            <button type = "button" class = "patient-action-button delete" title = "Delete patient" aria-label = "Delete patient">
                                <img src = "icons/delete.svg" alt = "">
                            </button>
                        </div>
                    `;

                    fragment.appendChild(row);
                });

                if(filteredPatients.length === 0) {
                    const row = document.createElement("tr");
                    const cell = row.insertCell();

                    cell.colSpan = 15;
                    cell.textContent = "No patient records found.";
                    cell.className = "empty-table-message";

                    fragment.appendChild(row);
                }

                tableBody.appendChild(fragment);
                recordCount.textContent = `Showing ${filteredPatients.length} of ${patients.length} records`;
                tableScroll.scrollTop = 0;
                updateSelectAll();

                if(typeof lucide !== "undefined") {
                    lucide.createIcons();
                }
            }

            // SEARCH, SORT, AND FILTER
            searchInput.addEventListener("input", renderPatients);
            sortSelect.addEventListener("change", renderPatients);

            sexFilter.addEventListener("change", () => {
                updateFilterAppearance();
                renderPatients();
            });

            cityFilter.addEventListener("change", () => {
                populateBarangayFilters();
                updateFilterAppearance();
                renderPatients();
            });

            barangayFilter.addEventListener("change", () => {
                updateFilterAppearance();
                renderPatients();
            });

            ageFilter.addEventListener("change", () => {
                updateFilterAppearance();
                renderPatients();
            });

            resetFiltersButton.addEventListener("click", () => {
                sexFilter.value = "";
                cityFilter.value = "";
                ageFilter.value = "";
                searchInput.value = "";

                populateBarangayFilters();
                updateFilterAppearance();
                renderPatients();
            });

            sortOrderButton.addEventListener("click", () => {
                ascending = !ascending;
                const icon = sortOrderButton.querySelector("img");

                if(icon) {
                    icon.style.transform = ascending ? "rotate(0deg)" : "rotate(180deg)";
                }

                sortOrderButton.title = ascending ? "Ascending" : "Descending";
                sortOrderButton.setAttribute("aria-label", ascending ? "Sort descending" : "Sort ascending");
                renderPatients();
            });

            // PATIENT SELECTION
            function updateSelectAll() {
                const checkboxes = [...tableBody.querySelectorAll(".patient-checkbox")];
                const checkedCount = checkboxes.filter(checkbox => checkbox.checked).length;

                selectAll.checked = checkboxes.length > 0 && checkedCount === checkboxes.length;

                // indeterminate -> only some rows are selected
                selectAll.indeterminate = checkedCount > 0 && checkedCount < checkboxes.length;
                selectAll.disabled = checkboxes.length === 0;
            }

            // event delegation since rows are generated dynamically
            tableBody.addEventListener("change", event => {
                if(!event.target.matches(".patient-checkbox")) {
                    return;
                }

                const row = event.target.closest("tr");
                const patientNo = row.dataset.patientNo;

                if(event.target.checked) {
                    selectedPatients.add(patientNo);
                }
                else {
                    selectedPatients.delete(patientNo);
                }

                row.classList.toggle("selected", event.target.checked);
                updateSelectAll();
            });

            // select all visible patients only
            selectAll.addEventListener("change", () => {
                const checked = selectAll.checked;

                tableBody.querySelectorAll(".patient-checkbox").forEach(checkbox => {
                    const row = checkbox.closest("tr");
                    const patientNo = row.dataset.patientNo;

                    checkbox.checked = checked;

                    if(checked) {
                        selectedPatients.add(patientNo);
                    }
                    else {
                        selectedPatients.delete(patientNo);
                    }

                    row.classList.toggle("selected", checked);
                });

                updateSelectAll();
            });

            // PATIENT ACTIONS

            const els = {
                layout: document.querySelector(".patient-layout"),
                panel: document.getElementById("patient-panel"),
                panelRef: document.getElementById("patient-panel-ref"),
                panelTitle: document.getElementById("patient-panel-title"),
                panelBody: document.getElementById("patient-panel-body"),
                panelForm: document.getElementById("patient-panel-form"),
                popup: document.getElementById("patient-popup"),
                popupForm: document.getElementById("patient-popup-form"),
                popupTitle: document.getElementById("patient-popup-title"),
                popupBody: document.getElementById("patient-popup-body")
            };

            let activePatient = null;
            let lastClickedRow = null;
            let popupAction = null;

            async function patientRequest(path = "", method = "GET", body = null) {
                const options = {method};

                if(body !== null) {
                    options.headers = {"Content-Type": "application/json"};
                    options.body = JSON.stringify(body);
                }

                const response = await fetch(`/api/patients${path}`, options);

                if(!response.ok) {  
                    const error = await response.json().catch(() => ({}));
                    throw new Error(error.message || `Request failed (${response.status}).`);
                }

                if(response.status === 204) {
                    return null;
                }

                return response.json();
            }

            const sections = [
                ["General Information", [
                    ["Patient Number", "PAT_NO"],
                    ["Last Name", "LASTNAME"],
                    ["First Name", "FNAME"],
                    ["Middle Name", "MNAME"],
                    ["Birth Date", "BIRTHDT"],
                    ["Sex", "SEX"],
                    ["Registration Date", "REGDATE"]
                ]],
                ["Contact Information", [
                    ["Phone", "PHONE"]
                ]],
                ["Residence Information", [
                    ["Address", "ADDRESS"],
                    ["Locality", "LOCALITY"],
                    ["Barangay Code", "BRGYCODE"],
                    ["Barangay", "BRGYNAME"],
                    ["City Code", "CITYCODE"],
                    ["City", "CITYNAME"]
                ]]
            ];

            const editable = new Set([
                "LASTNAME", "FNAME", "MNAME", "BIRTHDT",
                "SEX", "PHONE", "ADDRESS", "LOCALITY"
            ]);

            //loading localities from the dbase   
            const localities = new Map();
            const localityData = await patientRequest("/localities");

            localityData.forEach(p => {
                const locality = {
                    BRGYCODE: p.brgy_code,
                    BRGYNAME: p.brgy_name,
                    CITYCODE: p.city_code,
                    CITYNAME: p.city_name
                };

                localities.set(localityKey(locality), locality);
            });

            function localityKey(p) {
                return JSON.stringify([String(p.CITYCODE), String(p.BRGYCODE)]);
            }

            function todayDate() {
                const d = new Date();
                return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
            }

            // PATIENT DETAILS PANEL
            function buildSection(title, contentNode) {
                const section = document.createElement("section");
                section.className = "patient-panel-section";

                const h = document.createElement("h4");
                h.textContent = title;

                section.append(h, contentNode);
                return section;
            }

            function buildDl(pairs, mode = "view") {
                const dl = document.createElement("dl");

                pairs.forEach(([label, value, key]) => {
                    const dt = document.createElement("dt");
                    const dd = document.createElement("dd");

                    dt.textContent = label;

                    if(mode !== "view" && editable.has(key)) {
                        const input = document.createElement(
                            ["SEX", "LOCALITY"].includes(key) ? "select" : "input"
                        );

                        input.name = key;
                        input.setAttribute("aria-label", label);
                        input.required = ["LASTNAME", "FNAME", "SEX", "ADDRESS", "LOCALITY"].includes(key);

                        if(key === "SEX") {
                            input.add(new Option("Select sex", ""));
                            input.add(new Option("Male", "Male"));
                            input.add(new Option("Female", "Female"));
                            input.add(new Option("Unknown", "Unknown"));
                        }
                        else if(key === "LOCALITY") {
                            input.add(new Option("Select locality", ""));

                            [...localities.entries()].sort((a, b) => {
                                return `${a[1].CITYNAME} ${a[1].BRGYNAME}`.localeCompare(`${b[1].CITYNAME} ${b[1].BRGYNAME}`);
                            }).forEach(([code, p]) => {
                                input.add(new Option(`${p.BRGYNAME}, ${p.CITYNAME}`, code));
                            });
                        }
                        else {
                            input.type = key === "BIRTHDT" ? "date" : key === "PHONE" ? "tel" : "text";

                            if(key === "BIRTHDT") {
                                input.max = todayDate();
                            }
                        }

                        input.value = value ?? "";

                        const pencil = document.createElement("img");
                        pencil.src = "icons/edit.svg";
                        pencil.alt = "Editable";
                        pencil.title = "Editable field";

                        dt.appendChild(pencil);
                        dd.appendChild(input);
                    }
                    else {
                        dd.textContent = value == null || value === "" ? "—" : value;
                    }

                    dl.append(dt, dd);
                });

                return dl;
            }

            function renderFields(container, patient, mode) {
                sections.forEach(([title, fields]) => {
                    const pairs = fields.filter(([, key]) => {
                        if(mode === "view") {
                            return key !== "LOCALITY";
                        }

                        return editable.has(key) || (mode === "edit" && ["PAT_NO", "REGDATE"].includes(key));
                    }).map(([label, key]) => [
                        label,
                        key === "LOCALITY" ? localityKey(patient) : patient[key],
                        key
                    ]);

                    container.appendChild(buildSection(title, buildDl(pairs, mode)));
                });
            }

            function addButtons(container, label, cancel, danger = false) {
                const footer = document.createElement("div");
                footer.className = "patient-form-actions";

                const back = document.createElement("button");
                back.type = "button";
                back.textContent = "Cancel";
                back.onclick = cancel;

                const submit = document.createElement("button");
                submit.type = "submit";
                submit.textContent = label;
                submit.className = danger ? "patient-danger" : "patient-primary";

                footer.append(back, submit);
                container.appendChild(footer);
            }

            function showPatientError(container, message) {
                let error = container.querySelector(".patient-form-error");

                if(!error) {
                    error = document.createElement("p");
                    error.className = "patient-form-error";
                    error.style.color = "#c03939";
                    error.style.fontSize = "12px";
                    error.setAttribute("role", "alert");
                    container.appendChild(error);
                }

                error.textContent = message;
            }

            function renderPanel(patient, mode = "view") {
                els.panelRef.textContent = `Patient ${patient.PAT_NO}`;
                els.panelTitle.textContent = `${patient.FNAME ?? ""} ${patient.LASTNAME ?? ""}`;
                els.panelBody.replaceChildren();

                renderFields(els.panelBody, patient, mode);

                if(mode === "edit") {
                    addButtons(els.panelBody, "Save Changes", () => renderPanel(patient));
                }

                els.panelForm.onsubmit = async event => {
                    event.preventDefault();

                    if(mode !== "edit") {
                        return;
                    }

                    const submit = els.panelForm.querySelector("button[type='submit']");

                    if(submit.disabled) {
                        return;
                    }

                    submit.disabled = true;

                    try {
                        const saved = await patientRequest(
                            `/${encodeURIComponent(patient.PAT_NO)}`,
                            "PUT",
                            readFields(els.panelForm)
                        );

                        const updated = mapPatient(saved);

                        if(activePatient === patient) {
                            activePatient = updated;
                            renderPanel(updated);
                        }

                        try {
                            await refreshPatients();
                        }
                        catch(error) {
                            console.error(error);
                            alert("Changes saved. Reload the module to refresh the table.");
                        }
                    }
                    catch(error) {
                        if(activePatient === patient) {
                            showPatientError(els.panelBody, error.message);
                        }
                    }
                    finally {
                        submit.disabled = false;
                    }
                };
            }

            function openPanel() {
                els.layout.classList.add("panel-open");
                els.panel.setAttribute("aria-hidden", "false");
                els.panel.inert = false;
            }

            function closePanel() {
                if(lastClickedRow?.isConnected) {
                    lastClickedRow.focus();
                }

                els.layout.classList.remove("panel-open");
                els.panel.setAttribute("aria-hidden", "true");
                els.panel.inert = true;

                tableBody.querySelectorAll("tr.detail-selected").forEach(row => {
                    row.classList.remove("detail-selected");
                });

                activePatient = null;
                lastClickedRow = null;
            }

            async function selectPatient(patient, row, mode = "view") {
                activePatient = patient;
                lastClickedRow = row;

                tableBody.querySelectorAll("tr.detail-selected").forEach(row => {
                    row.classList.remove("detail-selected");
                });

                row.classList.add("detail-selected");

                els.panelRef.textContent = `Patient ${patient.PAT_NO}`;
                els.panelTitle.textContent = "Loading patient...";
                els.panelBody.replaceChildren();
                els.panelForm.onsubmit = event => event.preventDefault();

                openPanel();

                try {
                    const saved = await patientRequest(`/${encodeURIComponent(patient.PAT_NO)}`);

                    if(activePatient !== patient || lastClickedRow !== row) {
                        return;
                    }

                    const updated = mapPatient(saved);
                    activePatient = updated;
                    renderPanel(updated, mode);
                }
                catch(error) {
                    if(activePatient === patient) {
                        showPatientError(els.panelBody, error.message);
                    }
                }
            }

            function readFields(form) {
                const values = Object.fromEntries(new FormData(form));
                const locality = localities.get(values.LOCALITY);

                if(!locality) {
                    throw new Error("Please select a valid locality.");
                }

                return {
                    lastName: values.LASTNAME.trim(),
                    firstName: values.FNAME.trim(),
                    middleName: values.MNAME.trim() || null,
                    birthDate: values.BIRTHDT || null,
                    sex: values.SEX,
                    phone: values.PHONE.trim() || null,
                    address: values.ADDRESS.trim(),
                    brgyCode: locality.BRGYCODE
                };
            }

            // refresh table, filters, and information cards after local changes
            async function refreshPatients() {
                const city = cityFilter.value;
                const barangay = barangayFilter.value;

                const data = await patientRequest();
                patients = data.map(mapPatient);

                const patientNumbers = new Set(patients.map(p => String(p.PAT_NO)));

                selectedPatients.forEach(patientNo => {
                    if(!patientNumbers.has(patientNo)) {
                        selectedPatients.delete(patientNo);
                    }
                });

                if(activePatient && !patientNumbers.has(String(activePatient.PAT_NO))) {
                    closePanel();
                }

                populateCityFilters();
                cityFilter.value = [...cityFilter.options].some(o => o.value === city) ? city : "";

                populateBarangayFilters();
                barangayFilter.value = [...barangayFilter.options].some(o => o.value === barangay) ? barangay : "";

                updateFilterAppearance();
                renderPatients();
                updatePatientAnalytics();

                if(activePatient) {
                    lastClickedRow = [...tableBody.querySelectorAll("tr[data-patient-no]")].find(
                        row => row.dataset.patientNo === String(activePatient.PAT_NO)
                    ) ?? null;
                }
            }

            // PATIENT POPUPS
            function openPopup(mode, patient = null) {
                els.popupBody.replaceChildren();
                els.popupTitle.textContent = mode === "delete" ? "Delete Patient?" : "Register New Patient";

                if(mode === "delete") {
                    const message = document.createElement("p");
                    message.textContent = `Are you sure you want to delete ${patient.FNAME} ${patient.LASTNAME} (${patient.PAT_NO})?`;

                    els.popupBody.appendChild(message);

                    popupAction = async () => {
                        await patientRequest(
                            `/${encodeURIComponent(patient.PAT_NO)}`,
                            "DELETE"
                        );

                        if(activePatient?.PAT_NO === patient.PAT_NO) {
                            closePanel();
                        }

                        selectedPatients.delete(String(patient.PAT_NO));
                    };
                }
                else {
                    renderFields(els.popupBody, {}, "add");

                    popupAction = async () => {
                        await patientRequest(
                            "",
                            "POST",
                            readFields(els.popupForm)
                        );
                    };
                }

                addButtons(
                    els.popupBody,
                    mode === "delete" ? "Delete Patient" : "Register Patient",
                    () => els.popup.close(),
                    mode === "delete"
                );

                els.popup.showModal();
            }

            els.popupForm.addEventListener("submit", async event => {
                event.preventDefault();

                const submit = els.popupForm.querySelector("button[type='submit']");

                if(submit.disabled) {
                    return;
                }

                submit.disabled = true;

                try {
                    await popupAction();
                    els.popup.close();

                    try {
                        await refreshPatients();
                    }
                    catch(error) {
                        console.error(error);
                        alert("Changes saved. Reload the module to refresh the table.");
                    }
                }
                catch(error) {
                    showPatientError(els.popupBody, error.message);
                }
                finally {
                    submit.disabled = false;
                }
            });

            document.getElementById("patient-popup-close").addEventListener("click", () => {
                els.popup.close();
            });

            document.getElementById("patient-panel-close").addEventListener("click", closePanel);

            // close detail panel using escape
            const escapeHandler = event => {
                if(!els.layout.isConnected) {
                    document.removeEventListener("keydown", escapeHandler);
                    return;
                }

                if(event.key === "Escape" && !els.popup.open && els.layout.classList.contains("panel-open")) {
                    closePanel();
                }
            };

            document.addEventListener("keydown", escapeHandler);

            // ignore checkbox clicks when opening patient details
            tableBody.addEventListener("click", event => {
                if(event.target.closest("input, td:first-child")) {
                    return;
                }

                const row = event.target.closest("tr[data-patient-no]");

                if(!row) {
                    return;
                }

                const patient = patients.find(p => String(p.PAT_NO) === row.dataset.patientNo);

                if(!patient) {
                    return;
                }

                const button = event.target.closest(".patient-action-button");

                if(button?.classList.contains("delete")) {
                    openPopup("delete", patient);
                }
                else if(button?.classList.contains("edit")) {
                    selectPatient(patient, row, "edit");
                }
                else {
                    selectPatient(patient, row, "view");
                }
            });

            tableBody.addEventListener("keydown", event => {
                if(!event.target.matches("tr[data-patient-no]")) {
                    return;
                }

                if(event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    event.target.click();
                }
            });

            addPatientButton.addEventListener("click", () => {
                openPopup("add");
            });

            // PATIENT ANALYTICS
            function getPatientAge(birthDate) {
                if(!birthDate) {
                    return null;
                }

                const normalizedBirthDate = String(birthDate);
                const birth = /^\d{4}-\d{2}-\d{2}$/.test(normalizedBirthDate)
                    ? new Date(`${normalizedBirthDate}T00:00:00`)
                    : new Date(normalizedBirthDate);
                const today = new Date();

                if(Number.isNaN(birth.getTime()) || birth > today) {
                    return null;
                }

                let age = today.getFullYear() - birth.getFullYear();
                const monthDifference = today.getMonth() - birth.getMonth();

                // subtract 1 if birthday hasnt occurred yet this year
                if(monthDifference < 0 || (monthDifference === 0 && today.getDate() < birth.getDate())) {
                    age--;
                }

                return age;
            }

            function getCityCounts() {
                const cityCounts = {
                    "Caloocan": 0,
                    "Las Piñas": 0,
                    "Makati": 0,
                    "Malabon": 0,
                    "Mandaluyong": 0,
                    "Manila": 0,
                    "Marikina": 0,
                    "Muntinlupa": 0,
                    "Navotas": 0,
                    "Parañaque": 0,
                    "Pasay": 0,
                    "Pasig": 0,
                    "Pateros": 0,
                    "Quezon City": 0,
                    "San Juan": 0,
                    "Taguig": 0,
                    "Valenzuela": 0
                };

                patients.forEach(patient => {
                    const city = String(patient.CITYNAME ?? "").trim();

                    if(Object.hasOwn(cityCounts, city)) {
                        cityCounts[city]++;
                    }
                });

                return cityCounts;
            }

            // INFORMATION CARDS
            function updatePatientInformation() {
                const today = new Date();
                const totalPatients = patients.length;

                const monthlyRegistrations = patients.filter(patient => {
                    const date = new Date(patient.REGDATE + "T00:00:00");
                    return date <= today && date.getFullYear() === today.getFullYear() && date.getMonth() === today.getMonth();
                }).length;

                const barangays = new Set();

                patients.forEach(patient => {
                    if(patient.CITYCODE && patient.BRGYCODE) {
                        barangays.add(`${patient.CITYCODE}-${patient.BRGYCODE}`);
                    }
                });

                const femaleCount = patients.filter(patient => patient.SEX === "Female").length;
                const maleCount = patients.filter(patient => patient.SEX === "Male").length;
                const femaleMaleRatio = maleCount > 0 ? `${(femaleCount / maleCount).toFixed(2)} : 1` : femaleCount > 0 ? `${femaleCount} : 0` : "N/A";

                const ages = patients.map(patient => getPatientAge(patient.BIRTHDT)).filter(age => age !== null);
                const averageAge = ages.length > 0
                    ? (ages.reduce((sum, age) => sum + age, 0) / ages.length).toFixed(1)
                    : "N/A";

                const cityCounts = getCityCounts();
                const sortedCities = Object.entries(cityCounts).sort((a, b) => b[1] - a[1]);
                const mostRegisteredCity = sortedCities[0][1] > 0 ? sortedCities[0][0] : "N/A";

                document.getElementById("total-patients").textContent = totalPatients.toLocaleString();
                document.getElementById("monthly-registrations").textContent = monthlyRegistrations.toLocaleString();
                document.getElementById("barangays-represented").textContent = barangays.size.toLocaleString();
                document.getElementById("female-male-ratio").textContent = femaleMaleRatio;
                document.getElementById("average-age").textContent = averageAge;
                document.getElementById("most-registered-city").textContent = mostRegisteredCity;
            }

            // DISTRIBUTION CHARTS
            function renderDistribution(containerId, entries, total) {
                const container = document.getElementById(containerId);

                if(!container) {
                    return;
                }

                container.replaceChildren();

                // max count determines the longest bar; at least 1 to avoid division by 0
                const maxCount = Math.max(...entries.map(entry => entry[1]), 1);

                entries.forEach(([name, count]) => {
                    const percentage = total > 0 ? count / total * 100 : 0;
                    const barWidth = count / maxCount * 100;

                    const row = document.createElement("div");
                    row.className = "distribution-row";

                    const header = document.createElement("div");
                    header.className = "distribution-row-header";

                    const nameElement = document.createElement("span");
                    nameElement.className = "distribution-name";
                    nameElement.textContent = name;

                    const valueElement = document.createElement("span");
                    valueElement.className = "distribution-value";
                    valueElement.textContent = `${count.toLocaleString()} · `;

                    const percentageElement = document.createElement("span");
                    percentageElement.className = "distribution-percentage";
                    percentageElement.textContent = `${percentage.toFixed(1)}%`;

                    valueElement.appendChild(percentageElement);
                    header.appendChild(nameElement);
                    header.appendChild(valueElement);

                    const track = document.createElement("div");
                    track.className = "distribution-track";

                    const bar = document.createElement("div");
                    bar.className = "distribution-bar";
                    bar.style.width = `${barWidth}%`;

                    track.appendChild(bar);
                    row.appendChild(header);
                    row.appendChild(track);
                    container.appendChild(row);
                });
            }

            async function renderAgeDistribution() {
                const response = await fetch("/api/patients/age-distribution");

                if(!response.ok) {
                    throw new Error("Failed to load age distribution.");
                }

                const data = await response.json();
                const entries = Object.entries(data);
                const total = entries.reduce((sum, entry) => sum + entry[1], 0);

                renderDistribution("age-distribution", entries, total);
            }

            function renderCityDistribution() {
                const cityCounts = getCityCounts();
                const sortedCities = Object.entries(cityCounts).sort((a, b) => b[1] - a[1]);
                const totalCityPatients = Object.values(cityCounts).reduce((sum, count) => sum + count, 0);

                renderDistribution("city-distribution", sortedCities, totalCityPatients);
            }

            function updatePatientAnalytics() {
                updatePatientInformation();
                renderAgeDistribution().catch(error => {
                    console.error("Age distribution failed:", error);
                });
                renderCityDistribution();

                if(typeof lucide !== "undefined") {
                    lucide.createIcons();
                }
            }

            populateCityFilters();
            populateBarangayFilters();
            updateFilterAppearance();
            renderPatients();
            updatePatientAnalytics();
        }

        // CASES BY RECORDED RESIDENCE REPORT
        function initMem1Report() {
            const form = document.getElementById("report-filter-form");
            const startDate = document.getElementById("report-start-date");
            const endDate = document.getElementById("report-end-date");
            const cityFilter = document.getElementById("report-city");
            const barangayFilter = document.getElementById("report-barangay");
            const diseaseFilter = document.getElementById("report-disease");
            const classificationFilter = document.getElementById("report-classification");
            const outcomeFilter = document.getElementById("report-outcome");
            const searchInput = document.getElementById("report-search");
            const resetButton = document.getElementById("reset-report");
            const tableBody = document.getElementById("report-table-body");
            const recordCount = document.getElementById("report-record-count");
            const errorMessage = document.getElementById("report-error");
            const tableScroll = document.querySelector(".report-table-scroll");

            let reportRows = [];

            // SAMPLE CASE RECORDS
            const cities = [
                "Caloocan", "Las Piñas", "Makati", "Malabon",
                "Mandaluyong", "Manila", "Marikina", "Muntinlupa",
                "Navotas", "Parañaque", "Pasay", "Pasig", "Pateros",
                "Quezon City", "San Juan", "Taguig", "Valenzuela"
            ];

            // temporary values, replace w/ actual database enums
            const diseases = ["Dengue", "Measles", "Leptospirosis", "Influenza"];
            const classifications = ["Suspected", "Probable", "Confirmed"];
            const outcomes = ["Recovered", "Died", "Unknown"];
            const cases = [];

            function randomItem(array) {
                return array[Math.floor(Math.random() * array.length)];
            }

            for(let i = 1; i <= 2000; i++) {
                const cityIndex = Math.floor(Math.random() * cities.length);
                const barangay = 1 + Math.floor(Math.random() * 5);
                const month = String(1 + Math.floor(Math.random() * 11)).padStart(2, "0");
                const day = String(1 + Math.floor(Math.random() * 28)).padStart(2, "0");

                cases.push({
                    case_no: String(i).padStart(6, "0"),
                    pat_no: String(1 + Math.floor(Math.random() * 500)).padStart(4, "0"),
                    city_code: String(cityIndex + 1).padStart(3, "0"),
                    city_name: cities[cityIndex],
                    brgy_code: `${cityIndex + 1}-${barangay}`,
                    brgy_name: `Barangay ${barangay}`,
                    disease: randomItem(diseases),
                    reported_at: `2026-${month}-${day}T12:00:00`,
                    class: randomItem(classifications),
                    outcome: randomItem(outcomes)
                });
            }

            // REPORT FILTERS
            function populateOptions(select, entries, defaultLabel) {
                select.replaceChildren(new Option(defaultLabel, ""));

                entries.forEach(([value, label]) => {
                    select.add(new Option(label, value));
                });
            }

            populateOptions(cityFilter, cities.map((city, index) => [String(index + 1).padStart(3, "0"), city]), "All Cities");
            populateOptions(diseaseFilter, diseases.map(value => [value, value]), "All Diseases");
            populateOptions(classificationFilter, classifications.map(value => [value, value]), "All Classifications");
            populateOptions(outcomeFilter, outcomes.map(value => [value, value]), "All Outcomes");

            // barangay options depend on selected city
            function updateBarangayOptions() {
                const selectedCity = cityFilter.value;
                const barangays = new Map();

                cases.forEach(record => {
                    if(selectedCity && record.city_code !== selectedCity) {
                        return;
                    }

                    const label = selectedCity ? record.brgy_name : `${record.brgy_name}, ${record.city_name}`;
                    barangays.set(record.brgy_code, label);
                });

                const entries = [...barangays.entries()].sort((a, b) => a[1].localeCompare(b[1], undefined, { numeric: true }));

                populateOptions(barangayFilter, entries, "All Barangays");
            }

            cityFilter.addEventListener("change", updateBarangayOptions);
            updateBarangayOptions();

            // default date range is jan 1 to today
            function setDefaultDates() {
                const today = new Date();
                const year = today.getFullYear();
                const month = String(today.getMonth() + 1).padStart(2, "0");
                const day = String(today.getDate()).padStart(2, "0");

                startDate.value = `${year}-01-01`;
                endDate.value = `${year}-${month}-${day}`;
            }

            setDefaultDates();

            // GENERATE REPORT
            async function generateReport() {
                errorMessage.textContent = "";

                if(!startDate.value || !endDate.value) {
                    errorMessage.textContent = "Please select both reporting dates.";
                    return;
                }
                if(startDate.value > endDate.value) {
                    errorMessage.textContent = "Start date cannot be later than end date.";
                    return;
                }

                const params = new URLSearchParams({
                    startDate: startDate.value,
                    endDate: endDate.value
                });

                if(cityFilter.value) params.set("cityCode", cityFilter.value);
                if(barangayFilter.value) params.set("brgyCode", barangayFilter.value);
                if(diseaseFilter.value) params.set("disease", diseaseFilter.value);
                if(classificationFilter.value) params.set("classification", classificationFilter.value);
                if(outcomeFilter.value) params.set("outcome", outcomeFilter.value);

                try {
                    const response = await fetch(`/api/patients/residence-report?${params}`);

                    if(!response.ok) {
                        throw new Error("Failed to generate report.");
                    }

                    const data = await response.json();

                    reportRows = data.map(record => ({
                        city_name: record.city_name,
                        brgy_name: record.brgy_name,
                        disease: record.disease,
                        case_count: record.CaseCount,
                        patient_count: record.DistinctPatients,
                        confirmed_count: record.ConfirmedCases
                    }));

                    renderReport();
                }
                catch(error) {
                    errorMessage.textContent = error.message;
                    console.error(error);
                }
            }

            // RENDER REPORT TABLE
            function renderReport() {
                const search = searchInput.value.toLowerCase().trim();

                const visibleRows = reportRows.filter(record => [
                    record.city_name, record.brgy_name, record.disease,
                    record.case_count, record.patient_count, record.confirmed_count
                ].some(value => String(value).toLowerCase().includes(search)));

                tableBody.replaceChildren();
                const fragment = document.createDocumentFragment();

                visibleRows.forEach(record => {
                    const row = document.createElement("tr");

                    const values = [
                        record.city_name, record.brgy_name, record.disease,
                        record.case_count, record.patient_count, record.confirmed_count
                    ];

                    values.forEach(value => {
                        const cell = row.insertCell();
                        cell.textContent = typeof value === "number" ? value.toLocaleString() : value;
                    });

                    fragment.appendChild(row);
                });

                if(visibleRows.length === 0) {
                    const row = document.createElement("tr");
                    const cell = row.insertCell();

                    cell.colSpan = 6;
                    cell.className = "report-empty-message";
                    cell.textContent = reportRows.length === 0 ? "No cases matched the selected criteria." : "No report records matched your search.";

                    fragment.appendChild(row);
                }

                tableBody.appendChild(fragment);
                recordCount.textContent = `Showing ${visibleRows.length} of ${reportRows.length} report records`;
                tableScroll.scrollTop = 0;
            }

            form.addEventListener("submit", event => {
                event.preventDefault();
                generateReport();
            });

            searchInput.addEventListener("input", renderReport);

            resetButton.addEventListener("click", () => {
                cityFilter.value = "";
                diseaseFilter.value = "";
                classificationFilter.value = "";
                outcomeFilter.value = "";
                searchInput.value = "";

                updateBarangayOptions();
                setDefaultDates();
                generateReport();
            });

            generateReport();

            if(typeof lucide !== "undefined") {
                lucide.createIcons();
            }
        }

        // INITIALIZE MODULE
        initMem1Map().catch(error => {
            console.error("Map initialization failed:", error);
        });

        initMem1Table().catch(error => {
            console.error("Table initialization failed:", error);
        });

        try {
            initMem1Report();
        }
        catch(error) {
            console.error("Report initialization failed:", error);
        }
    })();