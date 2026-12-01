
async function initializeDashboard() {
    const confirmedCasesCounters = document.getElementById("confirmedCasesCounters");
    const confirmedCanvas = document.getElementById("confirmedCasesChart");
    const resultsCanvas = document.getElementById("laboratoryResultsChart");
    const diseaseCanvas = document.getElementById("diseaseDistributionChart");

    if (!confirmedCasesCounters || !confirmedCanvas || !resultsCanvas || !diseaseCanvas) {
        console.error("Dashboard chart elements not found.");
        return;
    }

    try {
        const [testsResponse, reportsResponse, confResponse] = await Promise.all([
            fetch("/api/labtests"),
            fetch("/api/labtest-reports"),
            fetch("/api/patients/confirmed-cases-vs-total")
        ]);

        if (!testsResponse.ok || !reportsResponse.ok || !confResponse.ok) {
            throw new Error("Unable to retrieve dashboard data.");
        }

        const confData = await confResponse.json();
        const labTests = await testsResponse.json();
        const reportData = await reportsResponse.json();

        // =====================================
        // CONFIRMED CASES RESULTS
        // =====================================

        const confirmedDiseases = [
            { name: "Dengue", key: "dengue" },
            { name: "Measles", key: "measles" },
            { name: "Leptospirosis", key: "leptospirosis" },
            { name: "Cholera", key: "cholera" },
            { name: "Typhoid", key: "typhoid" }
        ];
        const confirmedCounts = new Map(
            confirmedDiseases.map(({ name }) => [name.toLowerCase(), { total: 0, confirmed: 0 }])
        );

        confData.forEach(row => {
            const disease = String(row.Disease ?? row.disease ?? "").trim().toLowerCase();
            const counts = confirmedCounts.get(disease);

            if (counts) {
                counts.total += Number(row.TotalCases ?? row.totalCases ?? row.totalcases);
                counts.confirmed += Number(row.ConfirmedCases ?? row.confirmedCases ?? row.confirmedcases);
            }
        });

        confirmedDiseases.forEach(({ name, key }) => {
            const counts = confirmedCounts.get(name.toLowerCase());
            const percentage = counts.total > 0 ? counts.confirmed / counts.total * 100 : 0;

            document.getElementById(`confirmed-${key}-count`).textContent =
                `${counts.confirmed.toLocaleString()} / ${counts.total.toLocaleString()}`;
            document.getElementById(`confirmed-${key}-percent`).textContent =
                `${percentage.toFixed(1)}% of total cases`;
        });

        if (window.confirmedCasesChart instanceof Chart) {
            window.confirmedCasesChart.destroy();
        }

        window.confirmedCasesChart = new Chart(confirmedCanvas.getContext("2d"), {
            type: "bar",
            data: {
                labels: confirmedDiseases.map(({ name }) => name),
                datasets: [
                    {
                        label: "Total Cases",
                        data: confirmedDiseases.map(({ name }) =>
                            confirmedCounts.get(name.toLowerCase()).total
                        ),
                        backgroundColor: "#5799C6",
                        borderRadius: 5
                    },
                    {
                        label: "Confirmed Cases",
                        data: confirmedDiseases.map(({ name }) =>
                            confirmedCounts.get(name.toLowerCase()).confirmed
                        ),
                        backgroundColor: "#FF6961",
                        borderRadius: 5
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: "top"
                    },
                    tooltip: {
                        mode: "index",
                        intersect: false
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            precision: 0
                        },
                        title: {
                            display: true,
                            text: "Number of Cases"
                        }
                    },
                    x: {
                        title: {
                            display: true,
                            text: "Disease"
                        }
                    }
                }
            }
        });

        // =====================================
        // LABORATORY RESULTS
        // =====================================

        const resultLabels = [
            "Positive",
            "Negative",
            "Pending",
            "Inconclusive",
            "Invalid"
        ];

        const resultCounts = {
            Positive: 0,
            Negative: 0,
            Pending: 0,
            Inconclusive: 0,
            Invalid: 0
        };

        labTests.forEach(test => {
            if (Object.prototype.hasOwnProperty.call(resultCounts, test.result)) {
                resultCounts[test.result]++;
            }
        });

        // Update result counters
        document.getElementById("positiveCount").textContent =
            resultCounts.Positive.toLocaleString();

        document.getElementById("negativeCount").textContent =
            resultCounts.Negative.toLocaleString();

        document.getElementById("pendingCount").textContent =
            resultCounts.Pending.toLocaleString();

        document.getElementById("inconclusiveCount").textContent =
            resultCounts.Inconclusive.toLocaleString();

        document.getElementById("invalidCount").textContent =
            resultCounts.Invalid.toLocaleString();

        // Create results graph
        if (window.laboratoryResultsChart instanceof Chart) {
            window.laboratoryResultsChart.destroy();
        }

        window.laboratoryResultsChart = new Chart(
            resultsCanvas.getContext("2d"),
            {
                type: "bar",
                data: {
                    labels: resultLabels,
                    datasets: [{
                        label: "Number of Investigations",
                        data: resultLabels.map(result => resultCounts[result]),
                        backgroundColor: [
                            "#70ad9c",
                            "#6c9fba",
                            "#e6b86a",
                            "#a58bc4",
                            "#d98282"
                        ],
                        borderRadius: 9,
                        borderSkipped: false,
                        barPercentage: 0.65,
                        categoryPercentage: 0.7
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    animation: {
                        duration: 1000,
                        easing: "easeOutQuart"
                    },
                    plugins: {
                        legend: {
                            display: false
                        }
                    },
                    scales: {
                        y: {
                            beginAtZero: true,
                            ticks: {
                                precision: 0,
                                color: "#71817c"
                            },
                            grid: {
                                color: "#edf2ef"
                            },
                            title: {
                                display: true,
                                text: "Number of Investigations"
                            }
                        },
                        x: {
                            ticks: {
                                color: "#71817c"
                            },
                            grid: {
                                display: false
                            }
                        }
                    }
                }
            }
        );

        // =====================================
        // DISEASE DISTRIBUTION
        // =====================================

        const diseaseNames = [
            "Dengue",
            "Measles",
            "Leptospirosis",
            "Cholera",
            "Typhoid"
        ];

        const diseaseCounts = new Map(diseaseNames.map(disease => [disease, 0]));

        reportData.reports.forEach(report => {
            const disease = report.disease;

            if (disease) {
                diseaseCounts.set(
                    disease,
                    (diseaseCounts.get(disease) || 0) + Number(report.investigationCount)
                );
            }
        });
        const chartDiseaseNames = Array.from(diseaseCounts.keys());

        // Update disease counters
        document.getElementById("dengueCount").textContent =
            diseaseCounts.get("Dengue").toLocaleString();

        document.getElementById("measlesCount").textContent =
            diseaseCounts.get("Measles").toLocaleString();

        document.getElementById("leptospirosisCount").textContent =
            diseaseCounts.get("Leptospirosis").toLocaleString();

        document.getElementById("choleraCount").textContent =
            diseaseCounts.get("Cholera").toLocaleString();

        document.getElementById("typhoidCount").textContent =
            diseaseCounts.get("Typhoid").toLocaleString();

        // Create disease graph
        if (window.diseaseDistributionChart instanceof Chart) {
            window.diseaseDistributionChart.destroy();
        }

        window.diseaseDistributionChart = new Chart(
            diseaseCanvas.getContext("2d"),
            {
                type: "bar",
                data: {
                    labels: chartDiseaseNames,
                    datasets: [{
                        label: "Number of Investigations",
                        data: chartDiseaseNames.map(disease => diseaseCounts.get(disease)),
                        backgroundColor: [
                            "#70ad9c",
                            "#6c9fba",
                            "#e6b86a",
                            "#a58bc4",
                            "#d98282"
                        ],
                        borderRadius: 9,
                        borderSkipped: false,
                        barPercentage: 0.65,
                        categoryPercentage: 0.7
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    animation: {
                        duration: 1000,
                        easing: "easeOutQuart"
                    },
                    plugins: {
                        legend: {
                            display: false
                        }
                    },
                    scales: {
                        y: {
                            beginAtZero: true,
                            ticks: {
                                precision: 0,
                                color: "#71817c"
                            },
                            grid: {
                                color: "#edf2ef"
                            },
                            title: {
                                display: true,
                                text: "Number of Investigations"
                            }
                        },
                        x: {
                            ticks: {
                                color: "#71817c"
                            },
                            grid: {
                                display: false
                            }
                        }
                    }
                }
            }
        );

    } catch (error) {
        console.error("Failed to load laboratory dashboard:", error);

        [
            [confirmedCasesCounters, "Unable to load confirmed cases."],
            [confirmedCanvas.parentElement, "Unable to load confirmed cases chart."],
            [resultsCanvas.parentElement, "Unable to load laboratory results."],
            [diseaseCanvas.parentElement, "Unable to load disease distribution."]
        ].forEach(([canvas, message]) => {
            const errorMessage = document.createElement("p");
            errorMessage.style.color = "#c0392b";
            errorMessage.textContent = message;
            canvas.replaceChildren(errorMessage);
        });
    }
}

async function initializeCaseFollowupChart() {
    const canvas = document.getElementById("caseFollowupChart");
    const status = document.getElementById("caseFollowupChartStatus");
    const counters = [
        document.getElementById("zeroFollowupCases"),
        document.getElementById("oneFollowupCases"),
        document.getElementById("twoFollowupCases"),
        document.getElementById("threePlusFollowupCases")
    ];

    if (!canvas || !status || counters.some(counter => !counter)) {
        return;
    }

    try {
        const response = await fetch("/api/reports/case-followup-counts", { cache: "no-store" });

        if (!response.ok) {
            throw new Error("Unable to retrieve case follow-up counts.");
        }

        const counts = await response.json();

        if (!canvas.isConnected) {
            return;
        }

        const values = [counts.zero, counts.one, counts.two, counts.threePlus];
        counters.forEach((counter, index) => {
            counter.textContent = values[index].toLocaleString();
        });

        if (typeof Chart === "undefined") {
            throw new Error("Chart.js is unavailable.");
        }

        if (window.caseFollowupChart instanceof Chart) {
            window.caseFollowupChart.destroy();
        }

        window.caseFollowupChart = new Chart(canvas.getContext("2d"), {
            type: "bar",
            data: {
                labels: ["0", "1", "2", "3+"],
                datasets: [{
                    label: "Number of Cases",
                    data: values,
                    backgroundColor: ["#d98282", "#e6b86a", "#6c9fba", "#70ad9c"],
                    borderRadius: 9,
                    borderSkipped: false,
                    barPercentage: 0.65,
                    categoryPercentage: 0.7
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                animation: {
                    duration: 1000,
                    easing: "easeOutQuart"
                },
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        callbacks: {
                            title: items => items[0].label + " recorded follow-ups"
                        }
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: { precision: 0, color: "#71817c" },
                        grid: { color: "#edf2ef" },
                        title: { display: true, text: "Number of Cases" }
                    },
                    x: {
                        ticks: { color: "#71817c" },
                        grid: { display: false },
                        title: { display: true, text: "Recorded follow-ups per case" }
                    }
                }
            }
        });

        status.hidden = values.some(value => value > 0);
        status.textContent = "No cases have been registered yet.";
    } catch (error) {
        if (!canvas.isConnected) {
            return;
        }
        console.error("Failed to load case follow-up chart:", error);
        canvas.hidden = true;
        counters.forEach(counter => { counter.textContent = "—"; });
        status.hidden = false;
        status.classList.add("is-error");
        status.textContent = "Unable to load case follow-up counts. Reload the dashboard to try again.";
    }
}

async function initializeFacilityActivityChart() {
    const canvas = document.getElementById("facilityActivityChart");
    const status = document.getElementById("facilityActivityChartStatus");

    if(!canvas || !status) {
        return;
    }

    try {
        const response = await fetch("/api/facility/activity-report", { cache: "no-store" });

        if(!response.ok) {
            throw new Error("Unable to retrieve facility activity.");
        }

        const data = await response.json();
        const reports = Array.isArray(data) ? data : data.reports;

        if(!canvas.isConnected) {
            return;
        }

        const counts = {
            Hospital: { cases: 0, patients: 0 },
            HealthCenter: { cases: 0, patients: 0 }
        };

        // Aggregate report counts by facility type
        reports.forEach(report => {
            const type = counts[report.facType];

            if(type) {
                type.cases += Number(report.reportedCases || 0);
                type.patients += Number(report.distinctPatients || 0);
            }
        });

        document.getElementById("hospitalCaseCount").textContent = counts.Hospital.cases.toLocaleString();
        document.getElementById("healthCenterCaseCount").textContent = counts.HealthCenter.cases.toLocaleString();

        if(window.facilityActivityChart instanceof Chart) {
            window.facilityActivityChart.destroy();
        }

        window.facilityActivityChart = new Chart(canvas.getContext("2d"), {
            type: "bar",
            data: {
                labels: ["Hospital", "Health Center"],
                datasets: [
                    {
                        label: "Reported Cases",
                        data: [counts.Hospital.cases, counts.HealthCenter.cases],
                        backgroundColor: "#70ad9c",
                        borderRadius: 9,
                        borderSkipped: false
                    },
                    {
                        label: "Distinct Patients (per-facility sum)",
                        data: [counts.Hospital.patients, counts.HealthCenter.patients],
                        backgroundColor: "#6c9fba",
                        borderRadius: 9,
                        borderSkipped: false
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                animation: {
                    duration: 1000,
                    easing: "easeOutQuart"
                },
                plugins: {
                    legend: { position: "top" },
                    tooltip: { mode: "index", intersect: false }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: { precision: 0, color: "#71817c" },
                        grid: { color: "#edf2ef" },
                        title: { display: true, text: "Count" }
                    },
                    x: {
                        ticks: { color: "#71817c" },
                        grid: { display: false },
                        title: { display: true, text: "Facility Type" }
                    }
                }
            }
        });

        status.hidden = true;
    }
    catch(error) {
        console.error("Failed to load facility activity:", error);
        status.hidden = false;
        status.classList.add("is-error");
        status.textContent = "Unable to load facility activity.";
    }
}

initializeDashboard();
initializeCaseFollowupChart();
initializeFacilityActivityChart();
