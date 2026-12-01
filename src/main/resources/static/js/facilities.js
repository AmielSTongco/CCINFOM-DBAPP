    (function () {
        const API_BASE = "/api/facility";

        let typeChartInstance = null;
        let statusChartInstance = null;
        let refreshFacilityMap = null;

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

            return apiRequest(url.toString(), "GET");
        }

        async function apiRequest(path, method, body) {
            const options = { method, headers: {} };
            if(body !== undefined) {
                options.headers["Content-Type"] = "application/json";
                options.body = JSON.stringify(body);
            }

            const response = await fetch(path.startsWith("http") ? path : `${API_BASE}${path}`, options);
            const responseText = await response.text();

            if(!response.ok) {
                let message = "";

                try {
                    const errorBody = JSON.parse(responseText);
                    message = errorBody.detail || errorBody.message || "";
                }
                catch(_) {
                    message = responseText;
                }

                if(!message) {
                    switch(response.status) {
                        case 400:
                            message = "Invalid input. Please check the information provided.";
                            break;
                        case 404:
                            message = "The requested facility could not be found.";
                            break;
                        case 409:
                            message = method === "POST" && body?.facNo
                                ? `A facility with reference ${body.facNo} already exists. Please enter a different reference.`
                                : "This operation conflicts with an existing record.";
                            break;
                        case 500:
                            message = "An internal server error occurred. Please try again.";
                            break;
                        default:
                            message = `Request failed (${response.status}). Please try again.`;
                    }
                }

                throw new Error(message);
            }

            return responseText ? JSON.parse(responseText) : null;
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
                panelClose: document.getElementById("panel-close"),
                addButton: document.getElementById("btn-add-facility"),
                editButton: document.getElementById("btn-edit-facility"),
                deleteButton: document.getElementById("btn-delete-facility"),
                popup: document.getElementById("facility-popup"),
                popupForm: document.getElementById("facility-popup-form"),
                popupTitle: document.getElementById("facility-popup-title"),
                popupBody: document.getElementById("facility-popup-body"),
                popupError: document.getElementById("facility-popup-error"),
                popupClose: document.getElementById("facility-popup-close")
            };

            if (!els.body) return;

            let selectedFacNo = null;
            let lastClickedRow = null;
            let selectedFacility = null;
            let currentFacilities = [];
            let popupAction = null;
            let locationOptionsPromise = null;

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
            function renderKpis(rows = []) {
                const set = (id, value) => {
                    const el = document.getElementById(id);
                    if (el) el.textContent = value;
                };

                const statusOf = f => String(f.facStat ?? f.fac_stat ?? f.status ?? "").trim().toLowerCase();
                const bedsOf = f => Number(f.bedCount ?? f.bed_count ?? f.bedCap ?? f.bed_cap ?? 0) || 0;
                const catchPopOf = f => Number(f.catchPop ?? f.catch_pop ?? f.catchmentPop ?? f.catchment_pop ?? 0) || 0;

                const total = rows.length;
                const active = rows.filter(f => statusOf(f) === "active").length;
                const suspended = rows.filter(f => statusOf(f) === "suspended").length;
                const closed = rows.filter(f => statusOf(f) === "closed").length;
                const bedCapacity = rows.reduce((sum, f) => sum + bedsOf(f), 0);
                const catchPopulation = rows.reduce((sum, f) => sum + catchPopOf(f), 0);

                set("kpi-total-facilities", total.toLocaleString());
                set("kpi-active-facilities", active.toLocaleString());
                set("kpi-suspended-facilities", suspended.toLocaleString());
                set("kpi-closed-facilities", closed.toLocaleString());
                set("kpi-bed-capacity", bedCapacity.toLocaleString());
                set("kpi-catch-population", catchPopulation.toLocaleString());
            }

            function setActionButtonsEnabled(enabled) {
                if (els.editButton) els.editButton.disabled = !enabled;
                if (els.deleteButton) els.deleteButton.disabled = !enabled;
            }

            async function getLocationOptions() {
                if (!locationOptionsPromise) {
                    locationOptionsPromise = apiGet("/location-options").then(rows => rows.map(row => {
                        const locationId = row.LocationId ?? row.locationId ?? row.location_id;
                        const address = row.Address ?? row.address ?? "";
                        const barangay = row.Barangay ?? row.barangay ?? "";
                        const locality = row.Locality ?? row.locality ?? "";
                        return {
                            locationId: Number(locationId),
                            label: `${locality} — ${barangay}, ${address} (ID ${locationId})`
                        };
                    }));
                }

                const locations = await locationOptionsPromise;
                if (!locations.length) {
                    throw new Error("No saved locations are available. Add a location before registering a facility.");
                }
                return locations;
            }

            function appendFormField(container, labelText, name, options = {}) {
                const label = document.createElement("label");
                label.className = "facility-form-field";
                label.textContent = labelText + (options.required ? " *" : "");

                let input;
                if (options.choices) {
                    input = document.createElement("select");
                    input.appendChild(new Option(options.placeholder || "Select an option", ""));
                    options.choices.forEach(choice => input.appendChild(new Option(choice.label, choice.value)));
                } else {
                    input = document.createElement("input");
                    input.type = options.type || "text";
                    if (options.min !== undefined) input.min = String(options.min);
                    if (options.max !== undefined) input.max = String(options.max);
                    if (options.step !== undefined) input.step = String(options.step);
                    if (options.maxLength !== undefined) input.maxLength = options.maxLength;
                }

                input.name = name;
                input.className = "facility-form-control";
                input.value = options.value ?? "";
                input.required = Boolean(options.required);
                input.disabled = Boolean(options.disabled);
                input.readOnly = Boolean(options.readOnly);
                if (options.placeholder) input.placeholder = options.placeholder;
                label.appendChild(input);
                container.appendChild(label);
                return input;
            }

            function appendTypeFields(container, facility) {
                const fields = {
                    Hospital: [
                        ["Bed capacity", "bedCount", { type: "number", min: 0, step: 1 }],
                        ["Emergency services", "emergSvc", {
                            choices: [
                                { value: "Available", label: "Available" },
                                { value: "Unavailable", label: "Unavailable" },
                                { value: "Unknown", label: "Unknown" }
                            ],
                            placeholder: "Select service status"
                        }]
                    ],
                    HealthCenter: [
                        ["Catchment population", "catchPop", { type: "number", min: 0, step: 1 }],
                        ["RHU number", "rhuNo", { maxLength: 30 }]
                    ],
                    Laboratory: [
                        ["Laboratory license", "labLic", { maxLength: 60 }],
                        ["Biosafety level", "biosafe", {
                            required: true,
                            choices: [
                                { value: "BSL-1", label: "BSL-1" },
                                { value: "BSL-2", label: "BSL-2" },
                                { value: "BSL-3", label: "BSL-3" },
                                { value: "BSL-4", label: "BSL-4" }
                            ],
                            placeholder: "Select biosafety level"
                        }]
                    ]
                };

                Object.entries(fields).forEach(([type, typeFields]) => {
                    const group = document.createElement("div");
                    group.className = "facility-type-fields";   
                    group.dataset.facilityType = type;
                    const heading = document.createElement("h4");
                    heading.textContent = `${type} details`;
                    group.appendChild(heading);
                    typeFields.forEach(([label, name, options]) => {
                        appendFormField(group, label, name, {
                            ...options,
                            required: true,
                            value: facility[name] ?? ""
                        });
                    });
                    container.appendChild(group);
                });
            }

            function updateTypeFieldVisibility(form) {
                const selectedType = form.elements.facType.value;
                form.querySelectorAll("[data-facility-type]").forEach(group => {
                    const applicable = group.dataset.facilityType === selectedType;
                    group.hidden = !applicable;
                    group.querySelectorAll("input, select").forEach(field => {
                        field.required = applicable;
                        field.disabled = !applicable;
                    });
                });
            }

            function renderFacilityForm(container, facility, editing, restrictions, locations) {
                const form = editing ? document.createElement("form") : els.popupForm;
                if (editing) form.className = "facility-edit-form";

                const grid = document.createElement("div");
                grid.className = "facility-form-grid";

                let referenceInput = null;

                if(!editing) {
                    referenceInput = appendFormField(grid, "Facility reference", "facNo", {
                        required: true,
                        maxLength: 12,
                        placeholder: "Select facility type first"
                    });
                    referenceInput.disabled = true;
                }

                const typeInput = appendFormField(grid, "Facility type", "facType", {
                    required: true,
                    value: facility.facType || "",
                    disabled: editing && !restrictions.canChangeType,
                    choices: [
                        { value: "Hospital", label: "Hospital" },
                        { value: "HealthCenter", label: "Health center" },
                        { value: "Laboratory", label: "Laboratory" }
                    ],
                    placeholder: "Select facility type"
                });

                appendFormField(grid, "Facility name", "facName", {
                    required: true,
                    maxLength: 150,
                    value: facility.facName
                });
                appendFormField(grid, "Ownership", "owner", {
                    required: true,
                    value: facility.owner || "",
                    choices: [
                        { value: "Public", label: "Public" },
                        { value: "Private", label: "Private" },
                        { value: "Nonprofit", label: "Nonprofit" }
                    ],
                    placeholder: "Select ownership"
                });
                appendFormField(grid, "Facility location", "locationId", {
                    required: true,
                    value: facility.locationId === undefined ? "" : facility.locationId,
                    choices: locations.map(location => ({
                        value: location.locationId,
                        label: location.label
                    })),
                    placeholder: "Select an address"
                });
                appendFormField(grid, "Contact person", "contact", {
                    required: true,
                    maxLength: 120,
                    value: facility.contact
                });
                const phoneInput = appendFormField(grid, "Phone", "phone", {
                    type: "tel",
                    required: false,
                    maxLength: 11,
                    value: facility.phone ?? "",
                    placeholder: "09XXXXXXXXX"
                }); 

                phoneInput.inputMode = "numeric";
                phoneInput.pattern = "09[0-9]{9}";
                phoneInput.title = "Enter an 11-digit mobile number starting with 09.";

                phoneInput.addEventListener("input", () => {
                    phoneInput.value = phoneInput.value.replace(/\D/g, "").slice(0, 11);
                });

                const today = new Date();
                const localDate = [
                    today.getFullYear(),
                    String(today.getMonth() + 1).padStart(2, "0"),
                    String(today.getDate()).padStart(2, "0")
                ].join("-");
                const dateInput = appendFormField(grid, "Registration date", "regDate", {
                    type: "date",
                    required: true,
                    value: facility.regDate ? String(facility.regDate).slice(0, 10) : localDate,
                    disabled: editing
                });
                if (editing) {
                    dateInput.title = "Registration date is preserved and cannot be edited.";
                }

                appendFormField(grid, "Current status", "facStat", {
                    required: true,
                    value: facility.facStat || (editing ? "" : "Active"),
                    choices: [
                        { value: "Active", label: "Active" },
                        { value: "Suspended", label: "Suspended" },
                        { value: "Closed", label: "Closed" }
                    ],
                    placeholder: "Select current status"
                });

                appendTypeFields(grid, facility);

                // Automatically format facility reference
                if(!editing) {
                    const typeCodes = {
                        Hospital: "H",
                        Laboratory: "L",
                        HealthCenter: "C"
                    };

                    function updateReference() {
                        const code = typeCodes[typeInput.value];
                        const digits = referenceInput.value.replace(/\D/g, "").slice(0, 5);

                        referenceInput.disabled = !code;

                        if(!code) {
                            referenceInput.value = digits;
                            referenceInput.placeholder = "Select facility type first";
                            return;
                        }

                        const number = digits.length > 2 && !digits.startsWith("00")
                            ? `${digits.slice(0, 2)}-${digits.slice(2)}`
                            : digits;

                        referenceInput.value = `FAC-${code}-${number}`;
                        referenceInput.setCustomValidity("");
                    }

                    referenceInput.addEventListener("input", updateReference);

                    referenceInput.addEventListener("keydown", event => {
                        if(["Backspace", "Delete"].includes(event.key) && referenceInput.selectionStart <= 6 && referenceInput.selectionEnd <= 6) {
                            event.preventDefault();
                        }
                    });

                    referenceInput.addEventListener("blur", () => {
                        const digits = referenceInput.value.replace(/\D/g, "");
                        referenceInput.setCustomValidity(digits.length === 5 ? "" : "Enter exactly five digits.");
                    });

                    typeInput.addEventListener("change", updateReference);
                }

                typeInput.addEventListener("change", () => updateTypeFieldVisibility(form));
                if (editing) {
                    form.replaceChildren(grid);
                    if (!restrictions.canChangeType) {
                        const note = document.createElement("p");
                        note.className = "facility-restriction-note";
                        note.textContent = `Facility type is locked because it has linked ${restrictions.dependencies.join(", ")}.`;
                        form.appendChild(note);
                    }
                    container.appendChild(form);
                } else {
                    container.replaceChildren(grid);
                }

                function formatReference(field, prefix) {
                    if(!field) return;

                    field.maxLength = prefix.length + 5;
                    field.pattern = `${prefix}[0-9]{5}`;
                    field.placeholder = `${prefix}XXXXX`;
                    field.title = `Enter ${prefix} followed by five digits.`;

                    field.addEventListener("focus", () => {
                        if(!field.value) field.value = prefix;
                    });

                    field.addEventListener("input", () => {
                        const digits = field.value.replace(/\D/g, "").slice(0, 5);
                        field.value = prefix + digits;
                    });

                    field.addEventListener("blur", () => {
                        if(field.value === prefix) field.value = "";
                    });
                }

                formatReference(form.elements.labLic, "LIC-NCR-");
                formatReference(form.elements.rhuNo, "RHU-NCR-");

                updateTypeFieldVisibility(form);
                return form;
            }

            function readFacilityForm(form, existingFacility = null) {
                const value = name => {
                    const field = form.elements.namedItem(name);
                    return field ? field.value.trim() : "";
                };
                const facility = {
                    facNo: existingFacility ? existingFacility.facNo : value("facNo"),
                    facName: value("facName"),
                    facType: value("facType"),
                    owner: value("owner"),
                    locationId: Number(value("locationId")),
                    contact: value("contact"),
                    phone: value("phone") || null,
                    regDate: existingFacility ? existingFacility.regDate : value("regDate"),
                    facStat: value("facStat")
                };

                if (facility.facType === "Hospital") {
                    facility.bedCount = value("bedCount") || null;
                    facility.emergSvc = value("emergSvc") || null;
                } else if (facility.facType === "HealthCenter") {
                    facility.catchPop = value("catchPop") || null;
                    facility.rhuNo = value("rhuNo") || null;
                } else if (facility.facType === "Laboratory") {
                    facility.labLic = value("labLic") || null;
                    facility.biosafe = value("biosafe") || null;
                }

                return facility;
            }

            function setPopupError(message) {
                els.popupError.textContent = message || "";
                els.popupError.hidden = !message;
            }

            function appendFormActions(container, submitText, cancelAction, destructive = false) {
                const actions = document.createElement("div");
                actions.className = "facility-form-actions";

                const cancel = document.createElement("button");
                cancel.type = "button";
                cancel.className = "btn-secondary";
                cancel.textContent = "Cancel";
                cancel.addEventListener("click", cancelAction);

                const submit = document.createElement("button");
                submit.type = "submit";
                submit.className = destructive ? "btn-danger" : "btn-primary";
                submit.textContent = submitText;

                actions.append(cancel, submit);
                container.appendChild(actions);
            }

            function showSuccess(message) {
                document.querySelector(".facility-success-toast")?.remove();

                const toast = document.createElement("div");
                toast.className = "facility-success-toast";
                toast.setAttribute("role", "status");
                toast.textContent = "✓ " + message;
                document.body.appendChild(toast);

                setTimeout(() => toast.remove(), 3000);
            }

            async function openCreateDialog() {
                els.popupTitle.textContent = "Register new facility";
                setPopupError("");
                els.popupBody.replaceChildren();

                try {
                    const locations = await getLocationOptions();
                    if (!els.layout.isConnected) return;
                    renderFacilityForm(els.popupBody, {}, false, null, locations);
                    appendFormActions(els.popupBody, "Register facility", () => els.popup.close());
                    popupAction = async () => {
                        const facility = readFacilityForm(els.popupForm);
                        await apiRequest("", "POST", facility);
                        showSuccess("Facility added successfully.");
                        await refreshAfterMutation();
                    };
                    els.popup.showModal();
                } catch (error) {
                    setPopupError(error.message);
                    els.popupBody.replaceChildren();
                    els.popup.showModal();
                }
            }

            async function openDeleteDialog(facility = selectedFacility) {
                if (!facility) return;
                els.popupTitle.textContent = "Delete facility?";
                setPopupError("");
                els.popupBody.replaceChildren();

                const message = document.createElement("p");
                message.textContent = `Delete ${facility.facName} (${facility.facNo})? This action cannot be undone.`;
                els.popupBody.appendChild(message);

                try {
                    const restrictions = await apiGet(`/${encodeURIComponent(facility.facNo)}/restrictions`);
                    if (!els.layout.isConnected) return;

                    if (!restrictions.canDelete) {
                        const note = document.createElement("p");
                        note.className = "facility-restriction-note";
                        note.textContent = `This facility has linked ${restrictions.dependencies.join(", ")} and cannot be deleted. Its record must be preserved.`;
                        els.popupBody.appendChild(note);
                        appendFormActions(els.popupBody, "Delete facility", () => els.popup.close(), true);
                        els.popupForm.querySelector("button[type='submit']").disabled = true;
                        popupAction = null;
                    } else {
                        appendFormActions(els.popupBody, "Delete facility", () => els.popup.close(), true);
                        popupAction = async () => {
                            await apiRequest(`/${encodeURIComponent(facility.facNo)}`, "DELETE");
                            showSuccess("Facility deleted successfully.");
                            closePanel();
                            await refreshAfterMutation();
                        };
                    }
                } catch (error) {
                    setPopupError(error.message);
                    popupAction = null;
                }

                els.popup.showModal();
            }

            els.popupForm.addEventListener("submit", async event => {
                event.preventDefault();
                if (!popupAction) return;

                const submit = els.popupForm.querySelector("button[type='submit']");
                if (!submit || submit.disabled) return;
                submit.disabled = true;
                setPopupError("");

                try {
                    await popupAction();
                    els.popup.close();
                } catch (error) {
                    setPopupError(error.message);
                } finally {
                    if (submit.isConnected) submit.disabled = false;
                }
            });

            els.popupClose.addEventListener("click", () => els.popup.close());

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

                const actions = document.createElement("div");
                actions.className = "facility-panel-actions";
                const edit = document.createElement("button");
                edit.type = "button";
                edit.className = "btn-primary";
                edit.textContent = "Edit details";
                edit.addEventListener("click", () => editSelectedFacility());
                const remove = document.createElement("button");
                remove.type = "button";
                remove.className = "btn-danger";
                remove.textContent = "Delete facility";
                remove.addEventListener("click", () => openDeleteDialog(f));
                actions.append(edit, remove);
                els.panelBody.appendChild(actions);
            }

            async function editSelectedFacility() {
                if (!selectedFacility) return;

                const facilityNo = selectedFacility.facNo;
                try {
                    const [restrictions, locations] = await Promise.all([
                        apiGet(`/${encodeURIComponent(facilityNo)}/restrictions`),
                        getLocationOptions()
                    ]);
                    if (selectedFacNo !== facilityNo) return;

                    els.panelTitle.textContent = `Edit ${selectedFacility.facName}`;
                    els.panelBody.replaceChildren();

                    const form = renderFacilityForm(
                        els.panelBody,
                        selectedFacility,
                        true,
                        restrictions,
                        locations
                    );
                    appendFormActions(form, "Save changes", () => renderPanel(selectedFacility));
                    form.addEventListener("submit", async event => {
                        event.preventDefault();
                        const submit = form.querySelector("button[type='submit']");
                        if (!submit || submit.disabled) return;
                        submit.disabled = true;
                        const error = document.createElement("p");
                        error.className = "filter-error";
                        error.setAttribute("role", "alert");
                        error.hidden = true;
                        form.appendChild(error);

                        try {
                            const updated = readFacilityForm(form, selectedFacility);
                            await apiRequest(`/${encodeURIComponent(facilityNo)}`, "PUT", updated);
                            showSuccess("Facility edited successfully.");
                            await refreshAfterMutation(facilityNo);
                        } catch (requestError) {
                            error.textContent = requestError.message;
                            error.hidden = false;
                        } finally {
                            if (submit.isConnected) submit.disabled = false;
                        }
                    });
                } catch (error) {
                    showError(`Could not open facility editing: ${error.message}`);
                }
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
                selectedFacility = null;
                setActionButtonsEnabled(false);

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
                setActionButtonsEnabled(true);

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

                    selectedFacility = { locality: row.locality, ...saved };
                    renderPanel(selectedFacility);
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
                    tr.dataset.facilityNo = r.facNo;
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
                        layout: {
                            padding: 10
                        },
                        scales: {
                            x: {
                                grid: { display: false },
                                ticks: {
                                    color: "#687f76",
                                    font: { size: 11 }
                                }
                            },
                            y: {
                                beginAtZero: true,
                                grid: { color: "#e4ebe7" },
                                ticks: {
                                    precision: 0,
                                    color: "#687f76",
                                    font: { size: 11 }
                                }
                            }
                        },
                        plugins: {
                            legend: {
                                position: "top",
                                align: "center",
                                labels: {
                                    color: "#687f76",
                                    boxWidth: 14,
                                    padding: 15,
                                    font: { size: 11 }
                                }
                            }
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
                        layout: {
                            padding: 15
                        },
                        plugins: {
                            legend: {
                                position: "bottom",
                                align: "center",
                                labels: {
                                    color: "#687f76",
                                    boxWidth: 14,
                                    padding: 15,
                                    font: { size: 11 }
                                }
                            },
                            tooltip: {
                                callbacks: {
                                    label: context => {
                                        const total = context.dataset.data.reduce((sum, value) => sum + value, 0);
                                        const percentage = total > 0 ? context.raw / total * 100 : 0;
                                        return `${context.label}: ${context.raw} (${percentage.toFixed(2)}%)`;
                                    }
                                }
                            }
                        }
                    }
                });
            }   

            function initFacilityMap() {
                const mapElement = document.getElementById("map");
                if(!mapElement) return;
                if(typeof L === "undefined") {
                    console.error("Leaflet is not available; the facility map cannot be initialized.");
                    return;
                }

                const map = L.map(mapElement, {
                    zoomControl: false,
                    zoomSnap: 0,
                    dragging: false,
                    scrollWheelZoom: false,
                    doubleClickZoom: false,
                    touchZoom: false,
                    boxZoom: false,
                    keyboard: false
                });

                function getCityName(feature) {
                    return normalizeCityName(feature.properties?.adm3_en);
                }

                function normalizeCityName(cityName) {
                    return String(cityName ?? "")
                        .trim()
                        .replace(/^City of /i, "")
                        .replace(/ City$/i, "")
                        .replace(/^Municipality of /i, "")
                        .replace(/^Quezon$/i, "Quezon City")
                        .trim();
                }

                function getColor(percentage) {
                    return percentage > 20 ? "#800026" :
                        percentage > 10 ? "#BD0026" :
                        percentage > 5 ? "#E31A1C" :
                        percentage > 2.5 ? "#FC4E2A" :
                        percentage > 1 ? "#FD8D3C" :
                        percentage > 0 ? "#FEB24C" :
                                            "#FFEDA0";
                }

                Promise.all([
                    fetch("/ncr.geojson").then(response => {
                        if(!response.ok) {
                            throw new Error(`Failed to load NCR GeoJSON (${response.status}).`);
                        }
                        return response.json();
                    }),
                    apiGet("/count-by-city")
                ])
                .then(([data, facilityCountRows]) => {
                    if(!mapElement.isConnected) {
                        map.remove();
                        return;
                    }

                    let facilityCounts = {};
                    let totalFacilities = 0;

                    // Recompute counts and percentages whenever facility data changes
                    function updateCounts(rows) {
                        facilityCounts = Object.fromEntries(
                            rows.map(row => [normalizeCityName(row.city_name), Number(row.FacilityCount) || 0])
                        );
                        totalFacilities = Object.values(facilityCounts).reduce((sum, count) => sum + count, 0);
                    }

                    function getPercentage(city) {
                        const count = facilityCounts[city] ?? 0;
                        return totalFacilities > 0 ? count / totalFacilities * 100 : 0;
                    }

                    function getStyle(feature) {
                        return {
                            fillColor: getColor(getPercentage(getCityName(feature))),
                            fillOpacity: 1,
                            color: "#ffffff",
                            weight: 1.5
                        };
                    }

                    function getTooltip(city) {
                        const count = facilityCounts[city] ?? 0;
                        const percentage = getPercentage(city);
                        return `<strong>${city}</strong><br>${count.toLocaleString()} facilities (${percentage.toFixed(2)}%)`;
                    }

                    updateCounts(facilityCountRows);

                    const ncrLayer = L.geoJSON(data, {
                        style: getStyle,
                        onEachFeature: (feature, layer) => {
                            const city = getCityName(feature);
                            layer.bindTooltip(getTooltip(city), {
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

                    refreshFacilityMap = async () => {
                        if(!mapElement.isConnected) return;
                        const rows = await apiGet("/count-by-city");
                        updateCounts(rows);
                        ncrLayer.setStyle(getStyle);

                        ncrLayer.eachLayer(layer => {
                            layer.setTooltipContent(getTooltip(getCityName(layer.feature)));
                        });
                    };

                    function fitMap() {
                        if(!mapElement.isConnected) return;
                        map.invalidateSize({ animate: false, pan: false });

                        const bounds = ncrLayer.getBounds();
                        const size = map.getSize();

                        if(bounds.isValid() && size.x > 40 && size.y > 40) {
                            map.fitBounds(bounds, {
                                padding: [15, 15],
                                animate: false
                            });
                        }
                    }

                    requestAnimationFrame(fitMap);

                    const resizeObserver = new ResizeObserver(() => {
                        if(!mapElement.isConnected) {
                            resizeObserver.disconnect();
                            refreshFacilityMap = null;
                            map.remove();
                            return;
                        }
                        fitMap();
                    });

                    resizeObserver.observe(mapElement);
                })
                .catch(error => {
                    console.error("Failed to initialize facility map:", error);
                    if(mapElement.isConnected) map.remove();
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
                    currentFacilities = filtered;
                    renderTable(filtered);
                } catch (err) {
                    console.error("Failed to load facilities:", err);
                    els.body.innerHTML = "";
                    if (els.count) els.count.textContent = "";
                    showEmptyMessage(false);
                    showError("Could not load facilities. Please try again.");
                }
            }

            async function refreshAfterMutation(facilityNo = null) {
                await runSearch();
                await loadFacilityCharts();
                if (refreshFacilityMap) {
                    try {
                        await refreshFacilityMap();
                    } catch (error) {
                        console.error("Facility data saved, but the map could not be refreshed:", error);
                    }
                }

                if (!facilityNo || !selectedFacNo || selectedFacNo !== facilityNo) return;
                const facility = currentFacilities.find(item => item.facNo === facilityNo);
                const row = [...els.body.querySelectorAll("tr[data-facility-no]")]
                    .find(item => item.dataset.facilityNo === facilityNo);
                if (facility && row) {
                    await selectFacility(facility, row);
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

            if (els.addButton) els.addButton.addEventListener("click", openCreateDialog);
            if (els.editButton) els.editButton.addEventListener("click", editSelectedFacility);
            if (els.deleteButton) els.deleteButton.addEventListener("click", () => openDeleteDialog());

            loadFilterOptions();
            runSearch();
            loadFacilityCharts();
            initFacilityMap();
            initReportingFacilityReport();
        }

        function initReportingFacilityReport() {
            const form = document.getElementById("facility-report-form");
            const startInput = document.getElementById("facility-report-start-date");
            const endInput = document.getElementById("facility-report-end-date");
            const typeSelect = document.getElementById("facility-report-type");
            const ownershipSelect = document.getElementById("facility-report-ownership");
            const localitySelect = document.getElementById("facility-report-locality");
            const diseaseSelect = document.getElementById("facility-report-disease");
            const searchInput = document.getElementById("facility-report-search");
            const resetButton = document.getElementById("reset-facility-report");
            const errorElement = document.getElementById("facility-report-error");
            const emptyElement = document.getElementById("facility-report-empty");
            const tbody = document.getElementById("facility-report-body");
            const countElement = document.getElementById("facility-report-count");

            if (!form || !tbody) return;

            function populateOptions(select, values) {
                if (!select) return;

                const currentValue = select.value;
                const placeholder = select.options[0] ? select.options[0].cloneNode(true) : null;
                select.innerHTML = "";
                if (placeholder) select.appendChild(placeholder);

                [...new Set(values.filter(Boolean))]
                    .sort((a, b) => a.localeCompare(b))
                    .forEach(value => {
                        const option = document.createElement("option");
                        option.value = value;
                        option.textContent = value;
                        select.appendChild(option);
                    });

                if ([...select.options].some(option => option.value === currentValue)) {
                    select.value = currentValue;
                }
            }

            function showError(message) {
                if (!errorElement) return;
                errorElement.textContent = message;
                errorElement.hidden = !message;
            }

            function renderRows(rows) {
                tbody.innerHTML = "";
                const list = Array.isArray(rows) ? rows : [];

                if (emptyElement) emptyElement.hidden = list.length > 0;
                if (countElement) {
                    countElement.textContent = `${list.length} ${list.length === 1 ? "facility record" : "facility records"}`;
                }

                list.forEach(row => {
                    const tr = document.createElement("tr");
                    const reportedCases = Number(row.reportedCases ?? row.reportedcases ?? 0) || 0;
                    const distinctPatients = Number(row.distinctPatients ?? row.distinctpatients ?? 0) || 0;
                    const values = [
                        row.facNo ?? row.facno ?? "",
                        row.facName ?? row.facname ?? "",
                        row.facType ?? row.factype ?? "",
                        row.owner ?? row.ownership ?? "",
                        row.locality ?? "",
                        reportedCases,
                        distinctPatients
                    ];

                    values.forEach((value, index) => {
                        const td = document.createElement("td");
                        td.textContent = value;
                        if (index >= 5) {
                            td.classList.add("num");
                            if (value === 0) td.classList.add("zero");
                        }
                        tr.appendChild(td);
                    });

                    tbody.appendChild(tr);
                });
            }

            async function loadReport(seedOptions = false) {
                showError("");

                const startDate = startInput ? startInput.value : "";
                const endDate = endInput ? endInput.value : "";
                if (startDate && endDate && startDate > endDate) {
                    showError("Start date must be on or before end date.");
                    return;
                }

                try {
                    const rows = await apiGet("/activity-report", {
                        startDate,
                        endDate,
                        facType: typeSelect ? typeSelect.value : "",
                        owner: ownershipSelect ? ownershipSelect.value : "",
                        locality: localitySelect ? localitySelect.value : "",
                        disease: diseaseSelect ? diseaseSelect.value : "",
                        search: searchInput ? searchInput.value.trim() : ""
                    });

                    if (!Array.isArray(rows)) {
                        throw new Error("The activity report returned an invalid response.");
                    }

                    if (seedOptions) {
                        populateOptions(ownershipSelect, rows.map(row => row.owner ?? row.ownership));
                        populateOptions(localitySelect, rows.map(row => row.locality));
                    }
                    renderRows(rows);
                } catch (error) {
                    showError(error.message || "Unable to load report.");
                    renderRows([]);
                    if (emptyElement) emptyElement.hidden = true;
                }
            }

            if (diseaseSelect) {
                populateOptions(diseaseSelect, ["Dengue", "Measles", "Leptospirosis", "Cholera", "Typhoid"]);
            }

            form.addEventListener("submit", event => {
                event.preventDefault();
                loadReport();
            });

            if (searchInput) {
                searchInput.addEventListener("keydown", event => {
                    if (event.key === "Enter") {
                        event.preventDefault();
                        loadReport();
                    }
                });
            }

            if (resetButton) {
                resetButton.addEventListener("click", () => {
                    form.reset();
                    if (searchInput) searchInput.value = "";
                    showError("");
                    loadReport();
                });
            }

            loadReport(true);
        }

        if (document.readyState === "loading") {
            document.addEventListener("DOMContentLoaded", init);
        } else {
            init();
        }
    })();