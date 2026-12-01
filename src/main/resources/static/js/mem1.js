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

        let patients = data.map(patient => ({
            PAT_NO: patient.pat_no,
            LASTNAME: patient.last_name,
            FNAME: patient.first_name,
            MNAME: patient.middle_name,
            BIRTHDT: patient.birth_date,
            SEX: patient.sex,
            REGDATE: patient.reg_date,
            PHONE: patient.phone,
            ADDRESS: patient.address,
            BRGYCODE: patient.brgy_code,
            BRGYNAME: patient.brgy_name,
            CITYCODE: patient.city_code,
            CITYNAME: patient.city_name
        }));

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
            
            /*
            // ignore case and sort numbers naturally
            filteredPatients.sort((a, b) => {
                const comparison = String(a[sortBy] ?? "").localeCompare(String(b[sortBy] ?? ""), undefined, { sensitivity: "base", numeric: true });
                return ascending ? comparison : -comparison;
            });
            */

            tableBody.replaceChildren();

            // build rows before inserting into the DOM
            const fragment = document.createDocumentFragment();

            filteredPatients.forEach(patient => {
                const row = document.createElement("tr");
                const patientNo = String(patient.PAT_NO);
                row.dataset.patientNo = patientNo;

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
                    cell.textContent = patient[column] ?? "";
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
        tableBody.addEventListener("click", event => {
            const button = event.target.closest(".patient-action-button");

            if(!button) {
                return;
            }

            const row = button.closest("tr");
            const patientNo = row.dataset.patientNo;
            const patient = patients.find(patient => String(patient.PAT_NO) === patientNo);

            if(!patient) {
                return;
            }

            // placeholders for now
            if(button.classList.contains("view")) {
                console.log("View patient:", patientNo);
            }
            if(button.classList.contains("edit")) {
                console.log("Edit patient:", patientNo);
            }
            if(button.classList.contains("delete")) {
                console.log("Delete patient:", patientNo);
            }
        });

        addPatientButton.addEventListener("click", () => {
            console.log("Add new patient");
        });

        // PATIENT ANALYTICS
        function getPatientAge(birthDate) {
            if(!birthDate) {
                return null;
            }

            const birth = new Date(birthDate + "T00:00:00");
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

            const femaleCount = patients.filter(patient => patient.SEX === "F").length;
            const maleCount = patients.filter(patient => patient.SEX === "M").length;
            const femaleMaleRatio = maleCount > 0 ? `${(femaleCount / maleCount).toFixed(2)} : 1` : femaleCount > 0 ? `${femaleCount} : 0` : "N/A";

            const ages = patients.map(patient => getPatientAge(patient.BIRTHDT)).filter(age => age !== null);
            const averageAge = ages.length > 0 ? ages.reduce((sum, age) => sum + age, 0) / ages.length : 0;

            const cityCounts = getCityCounts();
            const sortedCities = Object.entries(cityCounts).sort((a, b) => b[1] - a[1]);
            const mostRegisteredCity = sortedCities[0][1] > 0 ? sortedCities[0][0] : "N/A";

            document.getElementById("total-patients").textContent = totalPatients.toLocaleString();
            document.getElementById("monthly-registrations").textContent = monthlyRegistrations.toLocaleString();
            document.getElementById("barangays-represented").textContent = barangays.size.toLocaleString();
            document.getElementById("female-male-ratio").textContent = femaleMaleRatio;
            document.getElementById("average-age").textContent = averageAge.toFixed(1);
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