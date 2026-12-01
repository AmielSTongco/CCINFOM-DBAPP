function initializeLaboratoryPanels() {
    const dashboard = document.getElementById("laboratoryDashboard");

    if (!dashboard) {
        console.error("Laboratory dashboard not found.");
        return;
    }

    // =====================================
    // SHARED DATA AND SETTINGS
    // =====================================

    const investigations = [];
    const admissions = [];

    const investigationsPerPage = 5;
    const recordsPerPage = 5;

    let editingIndex = null;
    let currentPage = 1;
    let currentRecordsPage = 1;

    let sortField = "caseReference";
    let sortDirection = "asc";

    // This function will be assigned when the Records panel is initialized.
    let refreshInvestigationRecords = function () {};

    // =====================================
    // DASHBOARD PANEL NAVIGATION
    // =====================================

    const cards = [
        { button: "investigationsButton", view: "investigationsView" },
        { button: "admissionsButton", view: "admissionsView" },
        { button: "recordsButton", view: "recordsView" },
        { button: "reportButton", view: "reportView" }
    ];

    function closeAllViews() {
        cards.forEach(function (card) {
            const view = document.getElementById(card.view);

            if (view) {
                view.style.display = "none";
            }
        });
    }

    cards.forEach(function (card) {
        const button = document.getElementById(card.button);
        const view = document.getElementById(card.view);

        if (!button || !view) {
            console.error("Missing element:", card.button, card.view);
            return;
        }

        button.addEventListener("click", function (event) {
            event.preventDefault();

            closeAllViews();
            dashboard.style.display = "none";
            view.style.display = "grid";

            if (card.view === "recordsView") {
                refreshInvestigationRecords();
            }
        });
    });

    document.querySelectorAll(".exit-panel-button").forEach(function (button) {
        button.addEventListener("click", function () {
            closeAllViews();
            dashboard.style.display = "grid";
        });
    });

    // =====================================
    // INVESTIGATIONS ELEMENTS
    // =====================================

    const caseReference = document.getElementById("caseReference");
    const testNumber = document.getElementById("testNumber");
    const laboratoryNumber = document.getElementById("laboratoryNumber");
    const laboratoryReference = document.getElementById("laboratoryReference");
    const testName = document.getElementById("testName");
    const specimen = document.getElementById("specimen");
    const dateTaken = document.getElementById("dateTaken");
    const dateReceived = document.getElementById("dateReceived");
    const resultDate = document.getElementById("resultDate");
    const result = document.getElementById("result");
    const remarks = document.getElementById("remarks");
    const saveButton = document.getElementById("saveInvestigation");
    const clearButton = document.getElementById("clearInvestigation");
    const searchInput = document.getElementById("searchInvestigations");
    const tableBody = document.getElementById("investigationTableBody");
    const previousPageButton = document.getElementById("previousPage");
    const nextPageButton = document.getElementById("nextPage");
    const pageInformation = document.getElementById("pageInformation");

    if (!caseReference || !testNumber || !laboratoryNumber || !laboratoryReference || !testName || !specimen || !dateTaken || !dateReceived || !resultDate || !result || !remarks || !saveButton || !clearButton || !searchInput || !tableBody || !previousPageButton || !nextPageButton || !pageInformation) {
        console.error("Some Investigations elements are missing.");
        return;
    }

    // =====================================
    // LOAD INVESTIGATION TYPES FROM BACKEND
    // =====================================

    let investigationTypes = [];

    async function loadInvestigationTypes() {
        testName.innerHTML = '<option value="">Loading investigation types...</option>';

        try {
            const response = await fetch("/api/investigations");

            if (!response.ok) {
                throw new Error("Failed to retrieve investigation types.");
            }

            investigationTypes = await response.json();
            testName.innerHTML = '<option value="">Select test name</option>';
            
            investigationTypes.forEach(function (investigation) {
                const option = document.createElement("option");
                option.value = investigation.investId;
                option.textContent = investigation.investName;
                testName.appendChild(option);
            });

            if (investigationTypes.length === 0) {
                testName.innerHTML = '<option value="">No investigation types available</option>';
            }

        } 
        
        catch (error) {
            console.error("Error loading investigation types:", error);
            testName.innerHTML = '<option value="">Unable to load investigation types</option>';
            alert("Unable to retrieve investigation types from the server.");
        }
    }

    async function loadLabTests() {
        try {
            // Wait for investigation types to finish loading first
            await loadInvestigationTypes();
            const response = await fetch("/api/labtests");

            if (!response.ok) {
                throw new Error("Failed to retrieve investigations.");
            }

            const labTests = await response.json();
            investigations.length = 0;

            labTests.forEach(function (labTest) {
                const selectedInvestigation = investigationTypes.find( function (item) {return item.investId === labTest.investId;});
                investigations.push({
                    caseReference: labTest.caseNo,
                    testNumber: labTest.testNo,
                    laboratoryNumber: labTest.labNo,
                    laboratoryReference: labTest.labRef,
                    investId: labTest.investId,
                    testName: selectedInvestigation
                        ? selectedInvestigation.investName
                        : "Unknown Investigation",
                    specimen: labTest.specimen,
                    dateTaken: labTest.takenAt
                        ? labTest.takenAt.substring(0, 16)
                        : "",
                    dateReceived: labTest.receivedAt
                        ? labTest.receivedAt.substring(0, 16)
                        : "",
                    resultDate: labTest.resultAt
                        ? labTest.resultAt.substring(0, 16)
                        : "",
                    result: labTest.result,
                    remarks: labTest.remarks || ""
                });
            });

            // Refresh the investigation table
            searchInvestigations(true);
            currentRecordsPage = 1;
            refreshInvestigationRecords();
        } 
        
        catch (error) {
            console.error("Error loading investigations:", error);
            alert("Unable to load investigation records from the server.");

        }
    }

    // =====================================
    // CLEAR INVESTIGATION FORM
    // =====================================

    function clearInvestigationForm() {
        caseReference.value = "";
        testNumber.value = "";
        laboratoryNumber.value = "";
        laboratoryReference.value = "";
        testName.value = "";
        specimen.value = "";
        dateTaken.value = "";
        dateReceived.value = "";
        resultDate.value = "";
        result.value = "Pending";
        remarks.value = "";

        editingIndex = null;
        saveButton.textContent = "Save Investigation";
    }

    clearButton.addEventListener("click", function () {
        clearInvestigationForm();
    });

    // =====================================
    // GET FORM DATA
    // =====================================

    function getInvestigationFormData() {
        const selectedTest = testName.selectedOptions[0];

        return {
            caseReference: caseReference.value.trim(),
            testNumber: testNumber.value.trim(),
            laboratoryNumber: laboratoryNumber.value.trim(),
            laboratoryReference: laboratoryReference.value.trim(),

            // Store the database ID and the readable test name separately
            investId: testName.value ? Number(testName.value) : null,
            testName: testName.value ? selectedTest.textContent : "",

            specimen: specimen.value,
            dateTaken: dateTaken.value,
            dateReceived: dateReceived.value,
            resultDate: resultDate.value,
            result: result.value,
            remarks: remarks.value.trim()
        };
    }

    // =====================================
    // VALIDATE INVESTIGATION
    // =====================================

    function validateInvestigation(data) {
        const requiredFields = [
            {
                value: data.caseReference,
                name: "Case Reference Number",
                field: caseReference
            },
            {
                value: data.testNumber,
                name: "Test Number",
                field: testNumber
            },
            {
                value: data.laboratoryNumber,
                name: "Laboratory Number",
                field: laboratoryNumber
            },
            {
                value: data.laboratoryReference,
                name: "Laboratory Reference",
                field: laboratoryReference
            },
            {
                value: data.testName,
                name: "Test Name",
                field: testName
            },
            {
                value: data.specimen,
                name: "Specimen",
                field: specimen
            },
            {
                value: data.dateReceived,
                name: "Date and Time Received",
                field: dateReceived
            }
        ];

        for (const item of requiredFields) {
            if (!item.value) {
                alert("Please enter the " + item.name + ".");
                item.field.focus();
                return false;
            }
        }

        if (!/^\d+$/.test(data.testNumber) || Number(data.testNumber) <= 0) {
            alert("Test Number must be a positive whole number.");
            testNumber.focus();
            return false;
        }

        // TAKEN <= RECEIVED
        if (data.dateTaken && new Date(data.dateReceived) < new Date(data.dateTaken)) {
            alert("Date and Time Received cannot be earlier than Date and Time Taken.");
            dateReceived.focus();
            return false;
        }

        // RESULT DATE IS REQUIRED FOR COMPLETED RESULTS
        if (data.result !== "Pending" && !data.resultDate) {
            alert("Please enter the Date and Time Resulted.");
            resultDate.focus();
            return false;
        }

        // PENDING RESULTS MUST NOT HAVE A RESULT DATE
        if (data.result === "Pending" && data.resultDate) {
            alert("A Pending investigation cannot have a Result Date.");
            resultDate.focus();
            return false;
        }

        // RECEIVED <= RESULT
        if (data.resultDate && new Date(data.resultDate) < new Date(data.dateReceived)) {
            alert("Date and Time Resulted cannot be earlier than Date and Time Received.");
            resultDate.focus();
            return false;
        }

        return true;
    }

    // =====================================
    // GET FILTERED INVESTIGATIONS
    // =====================================

    function getFilteredInvestigations() {
        const searchValue = searchInput.value.toLowerCase().trim();

        return investigations
            .map(function (record, index) {
                return {
                    record: record,
                    index: index
                };
            })
            .filter(function (item) {
                return Object.values(item.record).some(function (value) {
                    return String(value).toLowerCase().includes(searchValue);
                });
            });
    }

    // =====================================
    // DISPLAY INVESTIGATION RECORDS
    // =====================================

    function displayInvestigations(records) {
        tableBody.innerHTML = "";

        const sortedRecords = [...records].sort(function (a, b) {
            // 1. Received Date: newest first
            const receivedA = new Date(a.record.dateReceived).getTime();
            const receivedB = new Date(b.record.dateReceived).getTime();

            if (receivedA !== receivedB) {
                return receivedB - receivedA;
            }

            // 2. Case Number: ascending
            const caseA = String(a.record.caseReference).toLowerCase();
            const caseB = String(b.record.caseReference).toLowerCase();

            if (caseA < caseB) {
                return -1;
            }

            if (caseA > caseB) {
                return 1;
            }

            // 3. Test Number: ascending
            const testA = Number(a.record.testNumber);
            const testB = Number(b.record.testNumber);

            return testA - testB;
        });

        const totalPages = Math.max(1, Math.ceil(sortedRecords.length / investigationsPerPage));
        currentPage = Math.min(currentPage, totalPages);
        const startIndex = (currentPage - 1) * investigationsPerPage;
        const pageRecords = sortedRecords.slice(startIndex, startIndex + investigationsPerPage);

        if (pageRecords.length === 0) {
            const row = document.createElement("tr");
            const cell = document.createElement("td");

            cell.colSpan = 8;
            cell.className = "empty-table";

            cell.textContent = investigations.length === 0
                ? "No records available."
                : "No matching records found.";

            row.appendChild(cell);
            tableBody.appendChild(row);
        }

        pageRecords.forEach(function (item) {
            const investigation = item.record;
            const originalIndex = item.index;
            const row = document.createElement("tr");
            const values = [
                investigation.caseReference,
                investigation.testNumber,
                investigation.laboratoryNumber,
                investigation.testName,
                investigation.dateReceived
                    ? new Date(investigation.dateReceived).toLocaleString()
                    : "N/A",
                investigation.resultDate
                    ? new Date(investigation.resultDate).toLocaleString()
                    : "N/A",
                investigation.result
            ];

            values.forEach(function (value, index) {
                const cell = document.createElement("td");

                if (index === 6) {
                    const status = document.createElement("span");
                    status.className = "result-status " + String(value).toLowerCase().replace(/\s+/g, "-");
                    status.textContent = value || "N/A";
                    cell.appendChild(status);
                } 
                
                else {
                    cell.textContent = value || "N/A";
                }

                row.appendChild(cell);
            });

            const actionsCell = document.createElement("td");
            const editButton = document.createElement("button");
            editButton.type = "button";
            editButton.textContent = "Edit";
            editButton.className = "edit-button";
            editButton.dataset.index = originalIndex;
            const deleteButton = document.createElement("button");
            deleteButton.type = "button";
            deleteButton.textContent = "Delete";
            deleteButton.className = "delete-button";
            deleteButton.dataset.index = originalIndex;
            actionsCell.appendChild(editButton);
            actionsCell.appendChild(deleteButton);
            row.appendChild(actionsCell);
            tableBody.appendChild(row);
        });

        pageInformation.textContent = "Page " + currentPage + " of " + totalPages;
        previousPageButton.disabled = currentPage === 1;
        nextPageButton.disabled = currentPage === totalPages;
    }

    // =====================================
    // SEARCH INVESTIGATIONS
    // =====================================

    function searchInvestigations(resetPage) {
        if (resetPage !== false) {
            currentPage = 1;
        }

        displayInvestigations(getFilteredInvestigations());
    }

    searchInput.addEventListener("input", function () {
        searchInvestigations(true);
    });

    // =====================================
    // INVESTIGATIONS PAGINATION
    // =====================================

    previousPageButton.addEventListener("click", function () {
        if (currentPage > 1) {
            currentPage--;
            searchInvestigations(false);
        }
    });

    nextPageButton.addEventListener("click", function () {
        const totalPages = Math.max(1, Math.ceil(getFilteredInvestigations().length / investigationsPerPage));

        if (currentPage < totalPages) {
            currentPage++;
            searchInvestigations(false);
        }
    });

    // =====================================
    // SAVE OR UPDATE INVESTIGATION
    // =====================================

    saveButton.addEventListener("click", async function () {
        const newInvestigation = getInvestigationFormData();

        if (!validateInvestigation(newInvestigation)) {
            return;
        }

        // Check duplicate Case Reference + Test Number
        const duplicateIndex = investigations.findIndex(function (investigation, index) {
            return (investigation.caseReference.trim().toLowerCase() === newInvestigation.caseReference.toLowerCase() && String(investigation.testNumber) === String(newInvestigation.testNumber) && index !== editingIndex);
        });

        if (duplicateIndex !== -1) {
            alert("This Case Reference and Test Number combination already exists.");
            caseReference.focus();
            return;
        }

        // Convert frontend field names into backend field names
        const labTestData = {
            caseNo: newInvestigation.caseReference,
            testNo: Number(newInvestigation.testNumber),
            labNo: newInvestigation.laboratoryNumber,
            labRef: newInvestigation.laboratoryReference,
            investId: newInvestigation.investId,
            specimen: newInvestigation.specimen,
            takenAt: newInvestigation.dateTaken || null,
            receivedAt: newInvestigation.dateReceived || null,
            resultAt: newInvestigation.resultDate || null,
            result: newInvestigation.result,
            remarks: newInvestigation.remarks
        };

        try {
            let response;

            if (editingIndex === null) {
                // ADD NEW INVESTIGATION
                response = await fetch("/api/labtests", {method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(labTestData)});
            } 
            
            else {
                // UPDATE EXISTING INVESTIGATION
                const caseNo = encodeURIComponent(newInvestigation.caseReference);
                const testNo = encodeURIComponent(newInvestigation.testNumber);

                response = await fetch(`/api/labtests/${caseNo}/${testNo}`, {method: "PUT", headers: {"Content-Type": "application/json"},body: JSON.stringify(labTestData)});
            }

            if (!response.ok) {
                const errorMessage = await response.text();
                throw new Error(errorMessage || "Unable to save investigation.");
            }

            if (editingIndex === null) {
                investigations.push(newInvestigation);
                alert("Investigation saved successfully.");
            } 
            
            else {
                investigations[editingIndex] = newInvestigation;
                alert("Investigation updated successfully.");
            }

            clearInvestigationForm();
            searchInvestigations(true);
            currentRecordsPage = 1;
            refreshInvestigationRecords();
        } 
        
        catch (error) {
            console.error("Error saving investigation:", error);
            alert(error.message || "An error occurred while saving the investigation.");
        }
    });
 
    // =====================================
    // EDIT AND DELETE INVESTIGATIONS
    // =====================================

    tableBody.addEventListener("click", async function (event) {
        const target = event.target;

        if (!target.matches(".edit-button, .delete-button")) {
            return;
        }

        const index = Number(target.dataset.index);

        if (!Number.isInteger(index) || !investigations[index]) {
            return;
        }

        // EDIT RECORD
        if (target.classList.contains("edit-button")) {
            const investigation = investigations[index];

            if (investigation.result !== "Pending") {
                alert("Completed investigations cannot be edited.");
                return;
            }

            caseReference.value = investigation.caseReference;
            testNumber.value = investigation.testNumber;
            laboratoryNumber.value = investigation.laboratoryNumber;
            laboratoryReference.value = investigation.laboratoryReference;
            testName.value = investigation.investId;
            specimen.value = investigation.specimen;
            dateTaken.value = investigation.dateTaken || "";
            dateReceived.value = investigation.dateReceived || "";
            resultDate.value = investigation.resultDate || "";
            result.value = investigation.result;
            remarks.value = investigation.remarks;
            editingIndex = index;
            saveButton.textContent = "Update Investigation";
            caseReference.scrollIntoView({behavior: "smooth", block: "center"});
        }

        // DELETE RECORD
        if (target.classList.contains("delete-button")) {
            const investigation = investigations[index];

            if (investigation.result !== "Pending") {
                alert("Completed investigations cannot be deleted.");
                return;
            }

            const confirmed = confirm("Are you sure you want to delete this investigation?");

            if (!confirmed) {
                return;
            }

            try {
                const caseNo = encodeURIComponent(investigation.caseReference);
                const testNo = encodeURIComponent(investigation.testNumber);
                const response = await fetch(`/api/labtests/${caseNo}/${testNo}`, {method: "DELETE"});

                if (!response.ok) {
                    const errorMessage = await response.text();
                    throw new Error(errorMessage || "Unable to delete investigation.");
                }

                // Remove from frontend only after backend confirms deletion
                investigations.splice(index, 1);

                if (editingIndex === index) {
                    clearInvestigationForm();
                } 
                
                else if (editingIndex !== null && index < editingIndex) {
                    editingIndex--;
                }

                searchInvestigations(false);
                currentRecordsPage = 1;
                refreshInvestigationRecords();
                alert("Investigation deleted successfully.");

            } 
            
            catch (error) {
                console.error("Error deleting investigation:", error);
                alert(error.message || "An error occurred while deleting the investigation.");
            }
        }
    });

    // =====================================
    // ADMISSION ELEMENTS
    // =====================================

    const admissionCaseReference = document.getElementById("admissionCaseReference");
    const admissionNumber = document.getElementById("admissionNumber");
    const hospitalNumber = document.getElementById("hospitalNumber");
    const hospitalReference = document.getElementById("hospitalReference");
    const admissionDate = document.getElementById("admissionDate");
    const admissionWard = document.getElementById("admissionWard");
    const admissionStatus = document.getElementById("admissionStatus");
    const dischargeDate = document.getElementById("dischargeDate");
    const admissionRemarks = document.getElementById("admissionRemarks");
    const saveAdmissionButton = document.getElementById("saveAdmission");
    const clearAdmissionButton = document.getElementById("clearAdmission");
    const searchAdmissions = document.getElementById("searchAdmissions");
    const filterAdmissionDate = document.getElementById("filterAdmissionDate");
    const filterAdmissionStatus = document.getElementById("filterAdmissionStatus");
    const admissionTableBody = document.getElementById("admissionTableBody");
    const previousAdmissionPage = document.getElementById("previousAdmissionPage");
    const nextAdmissionPage = document.getElementById("nextAdmissionPage");
    const admissionPageInformation = document.getElementById("admissionPageInformation");
    const deathWarningGroup = document.getElementById("deathWarningGroup");

    // =====================================
    // ADMISSION STATUS FIELD VISIBILITY
    // =====================================

    function updateAdmissionStatusFields() {
        const isDied = admissionStatus.value === "Died";

        deathWarningGroup.style.display = isDied ? "block" : "none";
    }

    admissionStatus.addEventListener("change", updateAdmissionStatusFields);
    updateAdmissionStatusFields();
        
    // ---------------------------------
    // CHECK REQUIRED ELEMENTS
    // ---------------------------------

    if (admissionCaseReference && admissionNumber && hospitalNumber && hospitalReference && admissionDate && admissionWard && admissionStatus && dischargeDate && admissionRemarks && saveAdmissionButton && clearAdmissionButton && searchAdmissions && admissionTableBody && previousAdmissionPage && nextAdmissionPage && admissionPageInformation) {
        const admissionsPerPage = 5;
        let editingAdmissionIndex = null;
        let originalAdmissionKey = null;
        let currentAdmissionPage = 1;

        // ---------------------------------
        // CLEAR ADMISSION FORM
        // ---------------------------------

        function clearAdmissionForm() {
            admissionCaseReference.value = "";
            admissionNumber.value = "";
            hospitalNumber.value = "";
            hospitalReference.value = "";
            admissionDate.value = "";
            admissionWard.value = "";
            admissionStatus.value = "Admitted";
            dischargeDate.value = "";
            admissionRemarks.value = "";

            editingAdmissionIndex = null;
            originalAdmissionKey = null;
            saveAdmissionButton.textContent = "Save Admission";

            updateAdmissionStatusFields();
        }

        clearAdmissionButton.addEventListener("click", function () {
            clearAdmissionForm();
        });

        // ---------------------------------
        // GET ADMISSION FORM DATA
        // ---------------------------------

        function getAdmissionFormData() {
            return {
                caseReference: admissionCaseReference.value.trim(),
                admissionNumber: admissionNumber.value.trim(),
                hospitalNumber: hospitalNumber.value.trim(),
                hospitalReference: hospitalReference.value.trim(),
                admissionDate: admissionDate.value,
                admissionWard: admissionWard.value.trim(),
                admissionStatus: admissionStatus.value,
                dischargeDate: dischargeDate.value,
                admissionRemarks: admissionRemarks.value.trim()
            };
        }

        // ---------------------------------
        // LOAD ADMISSIONS FROM BACKEND
        // ---------------------------------

        async function loadAdmissions() {
            try {
                const response = await fetch("/api/admissions");

                if (!response.ok) {
                    throw new Error("Failed to retrieve admissions.");
                }

                const backendAdmissions = await response.json();

                // Clear existing frontend records.
                admissions.length = 0;

                // Convert backend records into frontend format.
                backendAdmissions.forEach(function (record) {
                    admissions.push({
                        caseReference: record.id.caseNo,
                        admissionNumber: String(record.id.admNo),
                        hospitalNumber: record.hospNo,
                        hospitalReference: record.hospRef,
                        admissionDate: record.admittedAt
                            ? record.admittedAt.substring(0, 16)
                            : "",
                        dischargeDate: record.dischargeAt
                            ? record.dischargeAt.substring(0, 16)
                            : "",
                        admissionWard: record.ward,
                        admissionStatus: record.admStat,
                        admissionRemarks: record.remarks || ""
                    });
                });

                refreshAdmissions(true);

                console.log("Admissions loaded successfully.");

            } catch (error) {
                console.error("Error loading admissions:", error);
                alert("Unable to load admission records from the server.");
            }
        }

        // ---------------------------------
        // VALIDATE ADMISSION
        // ---------------------------------

        function validateAdmission(data) {
            const requiredFields = [
                {
                    value: data.caseReference,
                    name: "Case Reference Number",
                    field: admissionCaseReference
                },
                {
                    value: data.admissionNumber,
                    name: "Admission Number",
                    field: admissionNumber
                },
                {
                    value: data.hospitalNumber,
                    name: "Hospital Number",
                    field: hospitalNumber
                },
                {
                    value: data.hospitalReference,
                    name: "Hospital Reference",
                    field: hospitalReference
                },
                {
                    value: data.admissionDate,
                    name: "Admission Date and Time",
                    field: admissionDate
                },
                {
                    value: data.admissionWard,
                    name: "Ward",
                    field: admissionWard
                },
                {
                    value: data.admissionStatus,
                    name: "Admission Status",
                    field: admissionStatus
                }
            ];

            for (const item of requiredFields) {
                if (!item.value) {
                    alert("Please enter the " + item.name + ".");
                    item.field.focus();
                    return false;
                }
            }

            // ADMISSION NUMBER VALIDATION
            const admissionNo = Number(data.admissionNumber);

            if (!/^\d+$/.test(data.admissionNumber) || !Number.isInteger(admissionNo) || admissionNo < 1 || admissionNo > 65535) {
                alert("Admission Number must be a positive whole number " + "between 1 and 65535.");
                admissionNumber.focus();
                return false;
            }

            // ADMISSION DATE VALIDATION
            const admissionDateValue = new Date(data.admissionDate);
            const now = new Date();

            if (isNaN(admissionDateValue.getTime())) {
                alert("Please enter a valid Admission Date and Time.");
                admissionDate.focus();
                return false;
            }

            if (admissionDateValue > now) {
                alert("Admission Date and Time cannot be in the future.");
                admissionDate.focus();
                return false;
            }

            const requiresDischargeDate = ["Discharged", "Transferred", "Died"].includes(data.admissionStatus);

            if (requiresDischargeDate && !data.dischargeDate) {
                alert("Please enter the Discharge Date and Time " + "for this admission status.");
                dischargeDate.focus();
                return false;
            }

            if (data.admissionStatus === "Admitted" && data.dischargeDate) {
                alert("An admission with Admitted status cannot have " + "a discharge date.");
                dischargeDate.focus();
                return false;
            }

            if (data.dischargeDate && new Date(data.dischargeDate) < new Date(data.admissionDate)) {
                alert("Discharge Date and Time cannot be earlier " + "than Admission Date and Time.");
                dischargeDate.focus();
                return false;
            }

            // DEATH DISPOSITION CONFIRMATION
            if (data.admissionStatus === "Died") {
                const confirmed = confirm("You selected Died. This requires the corresponding case outcome " + "and patient status to be updated. Do you want to continue?");

                if (!confirmed) {
                    admissionStatus.focus();
                    return false;
                }
            }

            return true;
        }

        // ---------------------------------
        // GET FILTERED ADMISSIONS
        // ---------------------------------

        function getFilteredAdmissions() {
            const searchValue = searchAdmissions.value.trim().toLowerCase();
            const selectedDate = filterAdmissionDate.value;
            const selectedStatus = filterAdmissionStatus.value;

            return admissions
                .map(function (record, index) {
                    return {record: record, index: index};
                })
                .filter(function (item) {
                    const record = item.record;
                    const matchesSearch = String(record.caseReference || "").toLowerCase().includes(searchValue) || String(record.admissionNumber || "").toLowerCase().includes(searchValue) || String(record.hospitalNumber || "").toLowerCase().includes(searchValue) || String(record.hospitalReference || "").toLowerCase().includes(searchValue);
                    const recordDate = record.admissionDate ? record.admissionDate.substring(0, 10) : "";
                    const matchesDate = !selectedDate || recordDate === selectedDate;
                    const matchesStatus = !selectedStatus || record.admissionStatus === selectedStatus;
                    return matchesSearch && matchesDate && matchesStatus;
                });
        }

        // ---------------------------------
        // DISPLAY ADMISSIONS
        // ---------------------------------

        function displayAdmissions(records) {
            admissionTableBody.innerHTML = "";
            const sortedRecords = [...records].sort(function (a, b) {

                // 1. Admission Date: Newest first
                const dateA = new Date(a.record.admissionDate).getTime();
                const dateB = new Date(b.record.admissionDate).getTime();

                if (dateA !== dateB) {
                    return dateB - dateA;
                }

                // 2. Case Reference: Ascending
                const caseComparison = String(a.record.caseReference).localeCompare(String(b.record.caseReference),undefined,{ numeric: true, sensitivity: "base" });

                if (caseComparison !== 0) {
                    return caseComparison;
                }

                // 3. Admission Number: Ascending
                return String(a.record.admissionNumber).localeCompare(String(b.record.admissionNumber),undefined,{ numeric: true, sensitivity: "base" });
            });

            const totalPages = Math.max(1,Math.ceil(sortedRecords.length / admissionsPerPage));
            currentAdmissionPage = Math.min(currentAdmissionPage,totalPages);
            const startIndex = (currentAdmissionPage - 1) * admissionsPerPage;
            const pageRecords = sortedRecords.slice(startIndex, startIndex + admissionsPerPage);

            if (pageRecords.length === 0) {
                const row = document.createElement("tr");
                const cell = document.createElement("td");
                cell.colSpan = 9;
                cell.className = "empty-table";
                cell.textContent = admissions.length === 0 ? "No admission records available." : "No matching admission records found.";
                row.appendChild(cell);
                admissionTableBody.appendChild(row);
            }

            pageRecords.forEach(function (item) {
                const record = item.record;
                const originalIndex = item.index;
                const row = document.createElement("tr");
                const values = [
                    record.caseReference,
                    record.admissionNumber,
                    record.hospitalNumber,
                    record.hospitalReference,
                    record.admissionDate ? new Date(record.admissionDate).toLocaleString() : "N/A",
                    record.dischargeDate ? new Date(record.dischargeDate).toLocaleString() : "N/A",
                    record.admissionWard,
                    record.admissionStatus
                ];

                values.forEach(function (value, index) {
                    const cell = document.createElement("td");

                    if (index === 7) {
                        const status = document.createElement("span");
                        status.className = "result-status " + String(value).toLowerCase().replace(/\s+/g, "-");
                        status.textContent = value || "N/A";
                        cell.appendChild(status);
                    } 
                    
                    else {
                        cell.textContent = value || "N/A";
                    }

                    row.appendChild(cell);
                });

                // ACTIONS
                const actionsCell = document.createElement("td");
                const editButton = document.createElement("button");
                editButton.type = "button";
                editButton.textContent = "Edit";
                editButton.className = "edit-button";
                editButton.dataset.index = originalIndex;
                const deleteButton = document.createElement("button");
                deleteButton.type = "button";
                deleteButton.textContent = "Delete";
                deleteButton.className = "delete-button";
                deleteButton.dataset.index = originalIndex;
                actionsCell.appendChild(editButton);
                actionsCell.appendChild(deleteButton);
                row.appendChild(actionsCell);
                admissionTableBody.appendChild(row);
            });

            admissionPageInformation.textContent = "Page " + currentAdmissionPage + " of " + totalPages;
            previousAdmissionPage.disabled = currentAdmissionPage === 1;
            nextAdmissionPage.disabled = currentAdmissionPage === totalPages;
        }

        // ---------------------------------
        // SEARCH ADMISSIONS
        // ---------------------------------

        function refreshAdmissions(resetPage) {
            if (resetPage !== false) {
                currentAdmissionPage = 1;
            }

            displayAdmissions(getFilteredAdmissions());
        }

        searchAdmissions.addEventListener("input", function () {refreshAdmissions(true);});
        filterAdmissionDate.addEventListener("change", function () {refreshAdmissions(true);});
        filterAdmissionStatus.addEventListener("change", function () {refreshAdmissions(true);});

        // ---------------------------------
        // SAVE OR UPDATE ADMISSION
        // ---------------------------------

        saveAdmissionButton.addEventListener("click", async function () {
            const newAdmission = getAdmissionFormData();

            if (!validateAdmission(newAdmission)) {
                return;
            }

            // Check duplicate Case Reference + Admission Number.
            const duplicateAdmission = admissions.findIndex(
                function (record, index) {
                    return (record.caseReference.trim().toLowerCase() === newAdmission.caseReference.trim().toLowerCase() && String(record.admissionNumber).trim() ===  String(newAdmission.admissionNumber).trim() && index !== editingAdmissionIndex);
                }
            );

            if (duplicateAdmission !== -1) {
                alert("This Case Reference Number and Admission Number combination already exists.");
                admissionNumber.focus();
                return;
            }

            const admissionData = {
                id: {admNo: Number(editingAdmissionIndex === null ? newAdmission.admissionNumber : originalAdmissionKey.admissionNumber), caseNo: editingAdmissionIndex === null ? newAdmission.caseReference : originalAdmissionKey.caseReference},
                hospNo: newAdmission.hospitalNumber,
                hospRef: newAdmission.hospitalReference,
                admittedAt: newAdmission.admissionDate,
                dischargeAt: newAdmission.dischargeDate || null,
                ward: newAdmission.admissionWard,
                admStat: newAdmission.admissionStatus,
                remarks: newAdmission.admissionRemarks || null
            };

            const isEditing = editingAdmissionIndex !== null;

            const url = isEditing ? "/api/admissions/" + encodeURIComponent(originalAdmissionKey.caseReference) + "/" + encodeURIComponent(originalAdmissionKey.admissionNumber) : "/api/admissions";

            try {
                const response = await fetch(url, {method: isEditing ? "PUT" : "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify(admissionData)});

                if (!response.ok) {
                    const errorMessage = await response.text();
                    throw new Error(errorMessage || "Unable to save admission.");
                }

                alert(isEditing ? "Admission updated successfully." : "Admission saved successfully.");
                clearAdmissionForm();
                await loadAdmissions();

            } 
            
            catch (error) {
                console.error("Error saving admission:", error);
                alert("Unable to save admission: " + error.message);
            }
        });

        // ---------------------------------
        // EDIT AND DELETE ADMISSIONS
        // ---------------------------------

        admissionTableBody.addEventListener("click", async function (event) {
            const target = event.target;

            if (!target.matches(".edit-button, .delete-button")) {
                return;
            }

            const index = Number(target.dataset.index);

            if (!Number.isInteger(index) || !admissions[index]) {
                return;
            }

            // EDIT ADMISSION
            if (target.classList.contains("edit-button")) {
                const record = admissions[index];
                admissionCaseReference.value = record.caseReference;
                admissionNumber.value = record.admissionNumber;
                hospitalNumber.value = record.hospitalNumber;
                hospitalReference.value = record.hospitalReference;
                admissionDate.value = record.admissionDate;
                admissionWard.value = record.admissionWard;
                admissionStatus.value = record.admissionStatus;
                dischargeDate.value = record.dischargeDate;
                admissionRemarks.value = record.admissionRemarks;
                updateAdmissionStatusFields();
                editingAdmissionIndex = index;
                originalAdmissionKey = {caseReference: record.caseReference, admissionNumber: record.admissionNumber};
                saveAdmissionButton.textContent = "Update Admission";
                admissionCaseReference.scrollIntoView({behavior: "smooth",block: "center"});
            }

            // DELETE ADMISSION
            if (target.classList.contains("delete-button")) {
                const confirmed = confirm("Are you sure you want to delete this admission?");

                if (!confirmed) {
                    return;
                }

                const record = admissions[index];

                try {
                    const response = await fetch("/api/admissions/" + encodeURIComponent(record.caseReference) + "/" + encodeURIComponent(record.admissionNumber), {method: "DELETE"});

                    if (!response.ok) {
                        const errorMessage = await response.text();
                        throw new Error(errorMessage || "Unable to delete admission.");
                    }

                    if (editingAdmissionIndex === index) {
                        clearAdmissionForm();
                    }

                    alert("Admission deleted successfully.");

                    await loadAdmissions();

                } 
                
                catch (error) {
                    console.error("Error deleting admission:", error);
                    alert("Unable to delete admission: " + error.message);
                }
            }
        });

        // ---------------------------------
        // ADMISSIONS PAGINATION
        // ---------------------------------

        previousAdmissionPage.addEventListener("click", function () {
            if (currentAdmissionPage > 1) {
                currentAdmissionPage--;
                refreshAdmissions(false);
            }
        });

        nextAdmissionPage.addEventListener("click", function () {
            const totalPages = Math.max(1, Math.ceil( getFilteredAdmissions().length / admissionsPerPage));

            if (currentAdmissionPage < totalPages) {
                currentAdmissionPage++;
                refreshAdmissions(false);
            }
        });

        // INITIAL DISPLAY
        loadAdmissions();
        console.log("Admissions functionality initialized.");

    } 
    
    else {
        console.warn("Some Admissions elements are missing. " + "Admissions functionality was not initialized.");
    }

    // =====================================
    // INVESTIGATION RECORDS ELEMENTS
    // =====================================

    const searchRecords = document.getElementById("searchRecords");
    const filterLaboratory = document.getElementById("filterLaboratory");
    const filterReceivedDate = document.getElementById("filterReceivedDate");
    const filterRecordResult = document.getElementById("filterRecordResult");
    const clearRecordFilters = document.getElementById("clearRecordFilters");
    const recordsTableBody = document.getElementById("recordsTableBody");
    const recordsPreviousPage = document.getElementById("recordsPreviousPage");
    const recordsNextPage = document.getElementById("recordsNextPage");
    const recordsPageInformation = document.getElementById("recordsPageInformation");
    const recordDetailsSection = document.getElementById("recordDetailsSection");
    const recordDetailsContent = document.getElementById("recordDetailsContent");
    const closeRecordDetails = document.getElementById("closeRecordDetails");

    // =====================================
    // CHECK RECORDS ELEMENTS
    // =====================================

    if (searchRecords && filterLaboratory && filterReceivedDate && filterRecordResult && clearRecordFilters && recordsTableBody && recordsPreviousPage && recordsNextPage && recordsPageInformation && recordDetailsSection && recordDetailsContent && closeRecordDetails) {

        // =====================================
        // POPULATE LABORATORY FILTER
        // =====================================

        function updateLaboratoryFilter() {
            const selectedLaboratory = filterLaboratory.value;

            const laboratories = [
                ...new Map(
                    investigations.map(function (record) {
                        return [
                            record.laboratoryNumber,
                            {
                                number: record.laboratoryNumber,
                                reference: record.laboratoryReference
                            }
                        ];
                    }).filter(function (item) {
                        return item[0];
                    })
                ).values()
            ].sort(function (a, b) {
                return a.number.localeCompare(b.number);
            });

            filterLaboratory.innerHTML = '<option value="">All Laboratories</option>';

            laboratories.forEach(function (laboratory) {
                const option = document.createElement("option");
                option.value = laboratory.number;
                option.textContent = laboratory.number + " (" + (laboratory.reference || "No Reference") + ")";
                filterLaboratory.appendChild(option);
            });

            if (laboratories.some(function (laboratory) {return laboratory.number === selectedLaboratory;})) {
                filterLaboratory.value = selectedLaboratory;
            }
        }

        // =====================================
        // FILTER INVESTIGATION RECORDS
        // =====================================

        function getFilteredInvestigationRecords() {
            const searchValue = searchRecords.value.trim().toLowerCase();
            const selectedLaboratory = filterLaboratory.value;
            const selectedDate = filterReceivedDate.value;
            const selectedResult = filterRecordResult.value;

            return investigations
                .map(function (record, index) {
                    return {
                        record: record,
                        index: index
                    };
                })
                .filter(function (item) {
                    const record = item.record;
                    const matchesSearch = String(record.caseReference || "").toLowerCase().includes(searchValue) || String(record.testNumber || "").toLowerCase().includes(searchValue) || String(record.laboratoryNumber || "").toLowerCase().includes(searchValue) || String(record.laboratoryReference || "").toLowerCase().includes(searchValue) || String(record.testName || "").toLowerCase().includes(searchValue);
                    const matchesLaboratory = !selectedLaboratory || record.laboratoryNumber === selectedLaboratory;
                    const matchesDate = !selectedDate || (record.dateReceived && record.dateReceived.slice(0, 10) === selectedDate);
                    const matchesResult = !selectedResult || record.result === selectedResult;
                    return (matchesSearch && matchesLaboratory && matchesDate && matchesResult);
                });
        }

        // =====================================
        // VIEW COMPLETE RECORD DETAILS
        // =====================================

        function viewInvestigationDetails(index) {
            const record = investigations[index];

            if (!record) {
                return;
            }

            recordDetailsContent.innerHTML = "";

            const details = [
                ["Case Reference Number", record.caseReference],
                ["Test Number", record.testNumber],
                ["Laboratory Number", record.laboratoryNumber],
                ["Laboratory Reference", record.laboratoryReference],
                ["Test Name", record.testName],
                ["Specimen", record.specimen],
                ["Date and Time Taken", record.dateTaken ? new Date(record.dateTaken).toLocaleString(): "N/A"],
                ["Date and Time Received", record.dateReceived ? new Date(record.dateReceived).toLocaleString() : "N/A"],
                ["Date and Time Resulted", record.resultDate ? new Date(record.resultDate).toLocaleString() : "N/A"],
                ["Result", record.result],
                ["Remarks", record.remarks || "No remarks provided."]
            ];

            details.forEach(function (detail) {
                const group = document.createElement("div");
                group.className = "record-detail-item";
                const label = document.createElement("strong");
                label.textContent = detail[0];
                const value = document.createElement("p");
                value.textContent = detail[1] || "N/A";
                group.appendChild(label);
                group.appendChild(value);
                recordDetailsContent.appendChild(group);
            });

            recordDetailsSection.style.display = "block";
            recordDetailsSection.scrollIntoView({behavior: "smooth", block: "center"});
        }

        // =====================================
        // DISPLAY INVESTIGATION RECORDS
        // =====================================

        function displayInvestigationRecords(records) {
            recordsTableBody.innerHTML = "";

            // Sort by newest received date first.
            const sortedRecords = [...records].sort(function (a, b) {
                const dateA = new Date(a.record.dateReceived).getTime();
                const dateB = new Date(b.record.dateReceived).getTime();
                return dateB - dateA;
            });

            const totalPages = Math.max(1, Math.ceil(sortedRecords.length / recordsPerPage));
            currentRecordsPage = Math.min(currentRecordsPage, totalPages);
            const startIndex = (currentRecordsPage - 1) * recordsPerPage;
            const pageRecords = sortedRecords.slice(startIndex, startIndex + recordsPerPage);

            if (pageRecords.length === 0) {
                const row = document.createElement("tr");
                const cell = document.createElement("td");

                cell.colSpan = 11;
                cell.className = "empty-table";

                cell.textContent = investigations.length === 0
                    ? "No investigation records available."
                    : "No matching investigation records found.";

                row.appendChild(cell);
                recordsTableBody.appendChild(row);
            }

            pageRecords.forEach(function (item) {
                const record = item.record;
                const originalIndex = item.index;
                const row = document.createElement("tr");
                const values = [
                    record.caseReference,
                    record.testNumber,
                    record.laboratoryNumber,
                    record.laboratoryReference,
                    record.testName,
                    record.specimen,
                    record.dateTaken
                        ? new Date(record.dateTaken).toLocaleString()
                        : "N/A",
                    record.dateReceived
                        ? new Date(record.dateReceived).toLocaleString()
                        : "N/A",
                    record.resultDate
                        ? new Date(record.resultDate).toLocaleString()
                        : "N/A",
                    record.result
                ];

                values.forEach(function (value, index) {
                    const cell = document.createElement("td");

                    if (index === 9) {
                        const status = document.createElement("span");
                        status.className = "result-status " + String(value).toLowerCase().replace(/\s+/g, "-");
                        status.textContent = value || "N/A";
                        cell.appendChild(status);
                    } 
                    
                    else {
                        cell.textContent = value || "N/A";
                    }

                    row.appendChild(cell);
                });

                // View Details button.
                const actionsCell = document.createElement("td");
                const viewButton = document.createElement("button");
                viewButton.type = "button";
                viewButton.textContent = "View";
                viewButton.className = "view-record-button";
                viewButton.dataset.index = originalIndex;
                actionsCell.appendChild(viewButton);
                row.appendChild(actionsCell);
                recordsTableBody.appendChild(row);
            });

            recordsPageInformation.textContent = "Page " + currentRecordsPage + " of " + totalPages;
            recordsPreviousPage.disabled = currentRecordsPage === 1;
            recordsNextPage.disabled = currentRecordsPage === totalPages;
        }

        // =====================================
        // REFRESH RECORDS PANEL
        // =====================================

        refreshInvestigationRecords = function () {
            updateLaboratoryFilter();
            displayInvestigationRecords(getFilteredInvestigationRecords());
        };

        // =====================================
        // SEARCH AND FILTER EVENTS
        // =====================================

        searchRecords.addEventListener("input", function () {
            currentRecordsPage = 1;
            refreshInvestigationRecords();
        });

        filterLaboratory.addEventListener("change", function () {
            currentRecordsPage = 1;
            refreshInvestigationRecords();
        });

        filterReceivedDate.addEventListener("change", function () {
            currentRecordsPage = 1;
            refreshInvestigationRecords();
        });

        filterRecordResult.addEventListener("change", function () {
            currentRecordsPage = 1;
            refreshInvestigationRecords();
        });

        // =====================================
        // CLEAR RECORD FILTERS
        // =====================================

        clearRecordFilters.addEventListener("click", function () {
            searchRecords.value = "";
            filterLaboratory.value = "";
            filterReceivedDate.value = "";
            filterRecordResult.value = "";
            currentRecordsPage = 1;
            recordDetailsSection.style.display = "none";
            refreshInvestigationRecords();
        });

        // =====================================
        // VIEW RECORD BUTTON
        // =====================================

        recordsTableBody.addEventListener("click", function (event) {
            const target = event.target.closest(".view-record-button");

            if (!target || !recordsTableBody.contains(target)) {
                return;
            }

            const index = Number(target.dataset.index);

            if (!Number.isInteger(index)) {
                return;
            }

            viewInvestigationDetails(index);
        });

        // =====================================
        // CLOSE RECORD DETAILS
        // =====================================

        closeRecordDetails.addEventListener("click", function () {
            recordDetailsSection.style.display = "none";
        });

        // =====================================
        // RECORDS PAGINATION
        // =====================================

        recordsPreviousPage.addEventListener("click", function () {
            if (currentRecordsPage > 1) {
                currentRecordsPage--;
                refreshInvestigationRecords();
            }
        });

        recordsNextPage.addEventListener("click", function () {
            const totalPages = Math.max(1, Math.ceil(getFilteredInvestigationRecords().length / recordsPerPage));

            if (currentRecordsPage < totalPages) {
                currentRecordsPage++;
                refreshInvestigationRecords();
            }
        });

        // Initial Records display.
        refreshInvestigationRecords();
        console.log("Investigation Records functionality initialized.");

    } 
    
    else {
        console.warn("Some Investigation Records elements are missing. " + "The Records panel functionality was not initialized.");
    }

   
    // =====================================
    // LABORATORY REPORT ELEMENTS
    // =====================================

    const reportDateFrom = document.getElementById("reportDateFrom");
    const reportDateTo = document.getElementById("reportDateTo");
    const reportLaboratory = document.getElementById("reportLaboratory");
    const reportSpecimen = document.getElementById("reportSpecimen");
    const reportDisease = document.getElementById("reportDisease");
    const reportResult = document.getElementById("reportResult");
    const reportMinimumCount = document.getElementById("reportMinimumCount");
    const generateReportButton = document.getElementById("generateReport");
    const clearReportFiltersButton = document.getElementById("clearReportFilters");
    const reportTableBody = document.getElementById("reportTableBody");
    const reportGeneratedMessage = document.getElementById("reportGeneratedMessage");
    const reportTotalInvestigations = document.getElementById("reportTotalInvestigations");
    const reportDistinctCases = document.getElementById("reportDistinctCases");
    const reportTotalLaboratories = document.getElementById("reportTotalLaboratories");
    const reportPositiveResults = document.getElementById("reportPositiveResults");
    const reportElementsExist = reportDateFrom && reportDateTo && reportLaboratory && reportSpecimen && reportDisease && reportResult && reportMinimumCount && generateReportButton && clearReportFiltersButton && reportTableBody && reportGeneratedMessage && reportTotalInvestigations && reportDistinctCases && reportTotalLaboratories && reportPositiveResults;

    if (reportElementsExist) {
        // ---------------------------------
        // UPDATE LABORATORY FILTER OPTIONS
        // ---------------------------------

        function updateReportLaboratories() {
            const selectedLaboratory = reportLaboratory.value;

            const laboratories = [
                ...new Set(
                    investigations
                        .map(record => record.laboratoryNumber)
                        .filter(value => value)
                )
            ].sort();

            reportLaboratory.innerHTML = "";

            const allOption = document.createElement("option");
            allOption.value = "";
            allOption.textContent = "All Laboratories";
            reportLaboratory.appendChild(allOption);

            laboratories.forEach(laboratory => {
                const option = document.createElement("option");
                option.value = laboratory;
                const matchingRecord = investigations.find(record => record.laboratoryNumber === laboratory);
                const laboratoryReference = matchingRecord ? matchingRecord.laboratoryReference : "";
                option.textContent = laboratoryReference ? `${laboratory} (${laboratoryReference})` : laboratory;
                reportLaboratory.appendChild(option);
            });

            if (laboratories.includes(selectedLaboratory)) {
                reportLaboratory.value = selectedLaboratory;
            }
        }

        // ---------------------------------
        // RESET REPORT DISPLAY
        // ---------------------------------

        function resetReportDisplay() {
            reportTotalInvestigations.textContent = "0";
            reportDistinctCases.textContent = "0";
            reportTotalLaboratories.textContent = "0";
            reportPositiveResults.textContent = "0";
            reportTableBody.innerHTML = "";
            const row = document.createElement("tr");
            const cell = document.createElement("td");
            cell.colSpan = 7;
            cell.className = "empty-table";
            cell.textContent = "Generate a report to display investigation summaries.";
            row.appendChild(cell);
            reportTableBody.appendChild(row);
            reportGeneratedMessage.textContent = "No report generated yet.";
        }

        // ---------------------------------
        // GENERATE REPORT FROM BACKEND
        // ---------------------------------

        async function generateLaboratoryReport() {
            const dateFrom = reportDateFrom.value;
            const dateTo = reportDateTo.value;
            const minimumCountValue = reportMinimumCount.value.trim();

            // Validate date range.
            if (dateFrom && dateTo && dateFrom > dateTo) {
                alert("The starting date cannot be later than the ending date.");
                return;
            }

            // Validate minimum investigation count.
            if (minimumCountValue !== "") {
                const minimumCount = Number(minimumCountValue);

                if (!Number.isInteger(minimumCount) || minimumCount < 1) {
                    alert("Minimum investigation count must be a positive whole number.");
                    reportMinimumCount.focus();
                    return;
                }
            }

            // Build backend request parameters.
            const params = new URLSearchParams();

            if (dateFrom) {
                params.append("dateFrom", dateFrom);
            }

            if (dateTo) {
                params.append("dateTo", dateTo);
            }

            if (reportLaboratory.value) {
                params.append("labNo", reportLaboratory.value);
            }

            if (reportDisease.value) {
                params.append("disease", reportDisease.value);
            }

            if (reportSpecimen.value) {
                params.append("specimen", reportSpecimen.value);
            }

            if (reportResult.value) {
                params.append("result", reportResult.value);
            }

            if (minimumCountValue !== "") {
                params.append("minInvestigationCount", minimumCountValue);
            }

            try {
                generateReportButton.disabled = true;
                reportGeneratedMessage.textContent = "Generating report...";
                const response = await fetch("/api/labtest-reports?" + params.toString());

                if (!response.ok) {
                    const errorMessage = await response.text();
                    throw new Error(errorMessage || "Unable to generate report.");
                }

                // The backend now returns an object instead of a plain array.
                const responseData = await response.json();
                const reportData = responseData.reports || [];
                const totalDistinctCases = Number(responseData.totalDistinctCases || 0);

                // ---------------------------------
                // CALCULATE SUMMARY STATISTICS
                // ---------------------------------

                const totalInvestigations = reportData.reduce((total, record) => total + Number(record.investigationCount || 0), 0);
                const distinctLaboratories = new Set(reportData.map(record => record.labNo).filter(Boolean));
                const positiveResults = reportData.filter(record => record.result === "Positive").reduce((total, record) => total + Number(record.investigationCount || 0), 0);

                // Update summary cards.
                reportTotalInvestigations.textContent = totalInvestigations;
                reportDistinctCases.textContent = totalDistinctCases;
                reportTotalLaboratories.textContent = distinctLaboratories.size;
                reportPositiveResults.textContent = positiveResults;

                // ---------------------------------
                // DISPLAY REPORT TABLE
                // ---------------------------------

                reportTableBody.innerHTML = "";

                if (reportData.length === 0) {
                    const row = document.createElement("tr");
                    const cell = document.createElement("td");
                    cell.colSpan = 7;
                    cell.className = "empty-table";
                    cell.textContent = "No investigation records match the selected filters.";
                    row.appendChild(cell);
                    reportTableBody.appendChild(row);
                }

                else {
                    reportData.forEach(function (record) {
                        const row = document.createElement("tr");
                        const values = [
                            record.labReference || "N/A",
                            record.labName || "N/A",
                            record.disease || "N/A",
                            record.specimen || "N/A",
                            record.result || "N/A",
                            record.investigationCount ?? 0,
                            record.distinctCases ?? 0
                        ];
                        values.forEach(function (value) {
                            const cell = document.createElement("td");
                            cell.textContent = value;
                            row.appendChild(cell);
                        });

                        reportTableBody.appendChild(row);
                    });
                }

                reportGeneratedMessage.textContent = `Report generated successfully. ${totalInvestigations} investigation record(s) included.`;
                console.log("Laboratory report generated successfully.");
            }

            catch (error) {
                console.error("Error generating laboratory report:", error);
                reportGeneratedMessage.textContent = "Unable to generate report.";
                alert("Unable to generate laboratory report: " + error.message);
            }

            finally {
                generateReportButton.disabled = false;
            }
        }

        // ---------------------------------
        // CLEAR REPORT FILTERS
        // ---------------------------------

        function clearReportFilters() {
            reportDateFrom.value = "";
            reportDateTo.value = "";
            reportLaboratory.value = "";
            reportSpecimen.value = "";
            reportDisease.value = "";
            reportResult.value = "";
            reportMinimumCount.value = "";
            resetReportDisplay();
            updateReportLaboratories();
        }

        // ---------------------------------
        // EVENT LISTENERS
        // ---------------------------------

        generateReportButton.addEventListener("click", generateLaboratoryReport);
        clearReportFiltersButton.addEventListener("click", clearReportFilters);
        updateReportLaboratories();
        resetReportDisplay();
    }

    // =====================================
    // INITIAL DISPLAY
    // =====================================

    loadLabTests();    
    console.log("Investigations functionality initialized.");
    console.log("Laboratory panels initialized successfully.");
}

// =====================================
// PAGE INITIALIZATION
// =====================================

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initializeLaboratoryPanels);
} 

else {
    initializeLaboratoryPanels();
}
