(function () {
    // NCR HEATMAP
    function initMem1Map() {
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

        // sample data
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

        function getColor(count) {
            if(count > 400) return "#800026";
            if(count > 300) return "#BD0026";
            if(count > 200) return "#E31A1C";
            if(count > 100) return "#FC4E2A";
            if(count > 50) return "#FD8D3C";
            if(count > 0) return "#FEB24C";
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

                    layer.bindTooltip(`${city}: ${count.toLocaleString()} cases`, {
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
    function initMem1Table() {
        // sample patient records
        let patients = [
            {
                PAT_NO: "0001",
                LASTNAME: "Santos",
                FNAME: "Maria",
                MNAME: "Reyes",
                BIRTHDT: "1998-04-12",
                SEX: "F",
                REGDATE: "2026-11-20",
                PHONE: "09123456789",
                ADDRESS: "123 Sample Street",
                BRGYCODE: "001",
                BRGYNAME: "Barangay 1",
                CITYCODE: "001",
                CITYNAME: "Manila"
            },
            {
                PAT_NO: "0002",
                LASTNAME: "Reyes",
                FNAME: "Juan",
                MNAME: "Cruz",
                BIRTHDT: "2001-07-23",
                SEX: "M",
                REGDATE: "2026-11-21",
                PHONE: "09987654321",
                ADDRESS: "456 Sample Street",
                BRGYCODE: "002",
                BRGYNAME: "Barangay 2",
                CITYCODE: "002",
                CITYNAME: "Quezon City"
            }
        ];

        // duplicate sample records with unique patient nos
        for(let i = 3; i <= 32; i++) {
            patients.push({
                ...patients[(i - 3) % 2],
                PAT_NO: String(i).padStart(4, "0")
            });
        }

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

            // ignore case and sort numbers naturally
            filteredPatients.sort((a, b) => {
                const comparison = String(a[sortBy] ?? "").localeCompare(String(b[sortBy] ?? ""), undefined, { sensitivity: "base", numeric: true });
                return ascending ? comparison : -comparison;
            });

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

        function renderAgeDistribution() {
            const ageGroups = {
                "0–12": 0,
                "13–17": 0,
                "18–24": 0,
                "25–34": 0,
                "35–44": 0,
                "45–54": 0,
                "55–64": 0,
                "65+": 0
            };

            let validAgeCount = 0;

            patients.forEach(patient => {
                const age = getPatientAge(patient.BIRTHDT);

                if(age === null) {
                    return;
                }

                validAgeCount++;

                if(age <= 12) {
                    ageGroups["0–12"]++;
                }
                else if(age <= 17) {
                    ageGroups["13–17"]++;
                }
                else if(age <= 24) {
                    ageGroups["18–24"]++;
                }
                else if(age <= 34) {
                    ageGroups["25–34"]++;
                }
                else if(age <= 44) {
                    ageGroups["35–44"]++;
                }
                else if(age <= 54) {
                    ageGroups["45–54"]++;
                }
                else if(age <= 64) {
                    ageGroups["55–64"]++;
                }
                else {
                    ageGroups["65+"]++;
                }
            });

            renderDistribution("age-distribution", Object.entries(ageGroups), validAgeCount);
        }

        function renderCityDistribution() {
            const cityCounts = getCityCounts();
            const sortedCities = Object.entries(cityCounts).sort((a, b) => b[1] - a[1]);
            const totalCityPatients = Object.values(cityCounts).reduce((sum, count) => sum + count, 0);

            renderDistribution("city-distribution", sortedCities, totalCityPatients);
        }

        function updatePatientAnalytics() {
            updatePatientInformation();
            renderAgeDistribution();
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
        function generateReport() {
            errorMessage.textContent = "";

            if(!startDate.value || !endDate.value) {
                errorMessage.textContent = "Please select both reporting dates.";
                return;
            }
            if(startDate.value > endDate.value) {
                errorMessage.textContent = "Start date cannot be later than end date.";
                return;
            }

            const filteredCases = cases.filter(record => {
                // remove time component for date comparison
                const reportedDate = record.reported_at.slice(0, 10);

                return reportedDate >= startDate.value &&
                    reportedDate <= endDate.value &&
                    (!cityFilter.value || record.city_code === cityFilter.value) &&
                    (!barangayFilter.value || record.brgy_code === barangayFilter.value) &&
                    (!diseaseFilter.value || record.disease === diseaseFilter.value) &&
                    (!classificationFilter.value || record.class === classificationFilter.value) &&
                    (!outcomeFilter.value || record.outcome === outcomeFilter.value);
            });

            // group by city, barangay, and disease
            const groups = new Map();

            filteredCases.forEach(record => {
                const key = JSON.stringify([record.city_code, record.brgy_code, record.disease]);

                if(!groups.has(key)) {
                    groups.set(key, {
                        city_code: record.city_code,
                        city_name: record.city_name,
                        brgy_code: record.brgy_code,
                        brgy_name: record.brgy_name,
                        disease: record.disease,
                        case_count: 0,
                        patients: new Set(),
                        confirmed_count: 0
                    });
                }

                const group = groups.get(key);

                group.case_count++;
                group.patients.add(record.pat_no);

                if(record.class === "Confirmed") {
                    group.confirmed_count++;
                }
            });

            // use set size to count distinct patients
            reportRows = [...groups.values()].map(group => ({
                city_code: group.city_code,
                city_name: group.city_name,
                brgy_code: group.brgy_code,
                brgy_name: group.brgy_name,
                disease: group.disease,
                case_count: group.case_count,
                patient_count: group.patients.size,
                confirmed_count: group.confirmed_count
            }));

            // if comparison returns 0, sort by next field
            reportRows.sort((a, b) => {
                return a.city_name.localeCompare(b.city_name) ||
                    a.brgy_name.localeCompare(b.brgy_name) ||
                    a.disease.localeCompare(b.disease) ||
                    a.city_code.localeCompare(b.city_code) ||
                    a.brgy_code.localeCompare(b.brgy_code);
            });

            renderReport();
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
    try {
        initMem1Map();
    }
    catch(error) {
        console.error("Map initialization failed:", error);
    }

    try {
        initMem1Table();
    }
    catch(error) {
        console.error("Table initialization failed:", error);
    }

    try {
        initMem1Report();
    }
    catch(error) {
        console.error("Report initialization failed:", error);
    }
})();