
async function initializeDashboard() {
    const resultsCanvas = document.getElementById("laboratoryResultsChart");
    const diseaseCanvas = document.getElementById("diseaseDistributionChart");

    if (!resultsCanvas || !diseaseCanvas) {
        console.error("Dashboard chart elements not found.");
        return;
    }

    try {
        const [testsResponse, reportsResponse] = await Promise.all([
            fetch("/api/labtests"),
            fetch("/api/labtest-reports")
        ]);

        if (!testsResponse.ok || !reportsResponse.ok) {
            throw new Error("Unable to retrieve dashboard data.");
        }

        const labTests = await testsResponse.json();
        const reportData = await reportsResponse.json();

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

        const diseaseCounts = {
            Dengue: 0,
            Measles: 0,
            Leptospirosis: 0,
            Cholera: 0,
            Typhoid: 0
        };

        reportData.reports.forEach(report => {
            const disease = report.disease;

            if (Object.prototype.hasOwnProperty.call(diseaseCounts, disease)) {
                diseaseCounts[disease] += Number(report.investigationCount);
            }
        });

        // Update disease counters
        document.getElementById("dengueCount").textContent =
            diseaseCounts.Dengue.toLocaleString();

        document.getElementById("measlesCount").textContent =
            diseaseCounts.Measles.toLocaleString();

        document.getElementById("leptospirosisCount").textContent =
            diseaseCounts.Leptospirosis.toLocaleString();

        document.getElementById("choleraCount").textContent =
            diseaseCounts.Cholera.toLocaleString();

        document.getElementById("typhoidCount").textContent =
            diseaseCounts.Typhoid.toLocaleString();

        // Create disease graph
        if (window.diseaseDistributionChart instanceof Chart) {
            window.diseaseDistributionChart.destroy();
        }

        window.diseaseDistributionChart = new Chart(
            diseaseCanvas.getContext("2d"),
            {
                type: "bar",
                data: {
                    labels: diseaseNames,
                    datasets: [{
                        label: "Number of Investigations",
                        data: diseaseNames.map(disease => diseaseCounts[disease]),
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

        resultsCanvas.parentElement.innerHTML =
            '<p style="color: #c0392b;">Unable to load laboratory results.</p>';

        diseaseCanvas.parentElement.innerHTML =
            '<p style="color: #c0392b;">Unable to load disease distribution.</p>';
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

initializeDashboard();
initializeCaseFollowupChart();
