package com.ccinfom.ccinfom_dbapp;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.CookieManager;
import java.net.CookiePolicy;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.init.ResourceDatabasePopulator;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class Member3IntegrationTests {
    @LocalServerPort
    private int port;

    @Autowired
    private JdbcTemplate jdbc;

    @Autowired
    private ObjectMapper json;

    private HttpClient client;

    @BeforeEach
    void resetDatabase() {
        new ResourceDatabasePopulator(new ClassPathResource("member3-test-data.sql")).execute(jdbc.getDataSource());
        client = HttpClient.newBuilder().cookieHandler(new CookieManager(null, CookiePolicy.ACCEPT_ALL)).build();
    }

    @Test
    void lookupResponsesKeepFrontendFieldNames() throws Exception {
        JsonNode lookups = getJson("/api/cases/lookups");
        assertThat(lookups.get("diseases").size()).isEqualTo(5);
        assertThat(lookups.get("facilities").get(0).get("facNo").asText()).isEqualTo("F1");
        assertThat(lookups.get("facilities").get(0).get("facName").asText()).isEqualTo("Central Health Center");
        assertThat(lookups.get("localities").get(0).get("code").asText()).isEqualTo("B1");
        assertThat(lookups.get("localities").get(0).get("name").asText()).contains("Barangay One");
        JsonNode patient = getJson("/api/cases/patients/P1");
        assertThat(patient.get("patientName").asText()).contains("Ana");
        assertThat(patient.get("locationId").asInt()).isEqualTo(1);
        assertThat(patient.get("locality").asText()).contains("Barangay One");
    }

    @Test
    void reportIncludesBoundaryDatesZeroActivityAndAllRecordedAttempts() throws Exception {
        JsonNode rows = getJson("/api/reports/followup-coverage?dateFrom=2026-01-01&dateTo=2026-01-31").get("rows");
        assertThat(rows.size()).isEqualTo(4);
        assertThat(rows.get(0).get("caseNo").asText()).isEqualTo("C-001");
        assertThat(rows.get(1).get("caseNo").asText()).isEqualTo("C-002");
        assertThat(rows.get(0).get("activityCount").asInt()).isZero();
        assertThat(rows.get(0).get("latestActivity").isNull()).isTrue();
        assertThat(rows.get(2).get("activityCount").asInt()).isEqualTo(1);
        assertThat(rows.get(3).get("caseNo").asText()).isEqualTo("C-003");
        assertThat(rows.get(3).get("activityCount").asInt()).isEqualTo(3);
        assertThat(rows.get(3).get("latestActivity").asText()).isEqualTo("2026-02-03T08:00:00");
    }

    @Test
    void reportFiltersUseEpisodeResidenceAndPositiveMinimumExcludesZeroCounts() throws Exception {
        JsonNode rows = getJson("/api/reports/followup-coverage?dateFrom=2026-01-01&dateTo=2026-01-31"
                + "&disease=Dengue&status=Closed&locality=B1&minCount=2").get("rows");
        assertThat(rows.size()).isEqualTo(1);
        assertThat(rows.get(0).get("caseNo").asText()).isEqualTo("C-003");
        JsonNode empty = getJson("/api/reports/followup-coverage?dateFrom=2026-01-01&dateTo=2026-01-31&minCount=4");
        assertThat(empty.get("rows").size()).isZero();
        assertThat(empty.get("message").asText()).contains("No cases qualify");
    }

    @ParameterizedTest
    @CsvSource({
        "disease=Measles, C-004",
        "status=UnderReview, C-002",
        "locality=B2, C-004",
        "minCount=1, C-004|C-003",
        "minCount=3, C-003",
        "dateFrom=2026-01-31&dateTo=2026-01-31, C-002",
        "dateFrom=2026-01-01&dateTo=2026-01-01, C-001"
    })
    void eachReportFilterWorksIndependently(String filter, String expectedReferences) throws Exception {
        String query = filter.startsWith("dateFrom=") ? filter : "dateFrom=2026-01-01&dateTo=2026-01-31&" + filter;
        JsonNode rows = getJson("/api/reports/followup-coverage?" + query).get("rows");
        assertThat(caseReferences(rows)).containsExactly(expectedReferences.split("\\|"));
    }

    @Test
    void reportReflectsSavedChangesAndOrdersTiedCountsByCaseReference() throws Exception {
        Map<String, Object> request = activity("NotReached");
        HttpResponse<String> response = send("POST", "/api/followups", request);
        assertThat(response.statusCode()).isEqualTo(201);
        JsonNode rows = getJson("/api/reports/followup-coverage?dateFrom=2026-01-01&dateTo=2026-01-31").get("rows");
        assertThat(caseReferences(rows)).containsExactly("C-002", "C-001", "C-004", "C-003");
        JsonNode row = rows.get(3);
        assertThat(row.get("patNo").asText()).isEqualTo("P3");
        assertThat(row.get("diseaseName").asText()).isEqualTo("Dengue");
        assertThat(row.get("facNo").asText()).isEqualTo("F2");
        assertThat(row.get("facilityName").asText()).isEqualTo("City Hospital");

        assertThat(send("DELETE", "/api/followups/C-001/1", removal()).statusCode()).isEqualTo(204);
        rows = getJson("/api/reports/followup-coverage?dateFrom=2026-01-01&dateTo=2026-01-31").get("rows");
        assertThat(caseReferences(rows)).containsExactly("C-001", "C-002", "C-004", "C-003");
        assertThat(rows.get(0).get("activityCount").asInt()).isZero();
        assertThat(rows.get(0).get("latestActivity").isNull()).isTrue();
    }

    @Test
    void reportRejectsReversedDatesAndNegativeMinimum() throws Exception {
        assertThat(send("GET", "/api/reports/followup-coverage?dateFrom=2026-02-01&dateTo=2026-01-01", null).statusCode())
                .isEqualTo(400);
        assertThat(send("GET", "/api/reports/followup-coverage?dateFrom=2026-01-01&dateTo=2026-01-31&minCount=-1", null).statusCode())
                .isEqualTo(400);
    }

    @Test
    void searchCombinesFiltersAndUsesNotificationThenReferenceOrder() throws Exception {
        JsonNode rows = getJson("/api/cases?facNo=F1&disease=Dengue&dateFrom=2026-01-01&dateTo=2026-01-31");
        assertThat(rows.size()).isEqualTo(2);
        assertThat(rows.get(0).get("caseNo").asText()).isEqualTo("C-002");
        assertThat(getJson("/api/cases?q=Ana").get(0).get("patNo").asText()).isEqualTo("P1");
        assertThat(getJson("/api/cases?q=F2&classification=Confirmed&status=Closed").size()).isEqualTo(1);
        assertThat(getJson("/api/cases?caseNo=C-001&patNo=P1&name=Ana").size()).isEqualTo(1);
        jdbc.update("UPDATE cases SET reported_at = '2026-01-01 00:00:00' WHERE case_no = 'C-002'");
        rows = getJson("/api/cases?facNo=F1&dateTo=2026-01-31");
        assertThat(rows.get(0).get("caseNo").asText()).isEqualTo("C-001");
        assertThat(rows.get(1).get("caseNo").asText()).isEqualTo("C-002");
    }

    @ParameterizedTest
    @ValueSource(strings = {
        "q=Ana%20Maria%20Santos",
        "q=Santos%2C%20Ana%20Maria",
        "name=Santos%2C%20Ana%20Maria",
        "name=Maria"
    })
    void patientSearchSupportsFullDisplayedNamesAndMiddleNames(String query) throws Exception {
        jdbc.update("UPDATE patients SET middle_name = 'Maria' WHERE pat_no = 'P1'");
        JsonNode rows = getJson("/api/cases?" + query);
        assertThat(caseReferences(rows)).containsExactly("C-001");
        assertThat(rows.get(0).get("patientName").asText()).isEqualTo("Santos, Ana Maria");
    }

    @Test
    void registrationRequiresMatchingCheckedSessionAndRejectsAnActiveEpisode() throws Exception {
        Map<String, Object> request = registration("P6", "NEW");
        assertThat(send("POST", "/api/cases", request).statusCode()).isEqualTo(400);
        request.put("checkToken", check("P1", "Dengue"));
        assertThat(send("POST", "/api/cases", request).statusCode()).isEqualTo(400);
        request.put("patNo", "P1");
        assertThat(send("POST", "/api/cases", request).statusCode()).isEqualTo(409);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM cases", Integer.class)).isEqualTo(5);
    }

    @Test
    void registrationRequiresEpisodeConfirmationAndTheCheckedDisease() throws Exception {
        Map<String, Object> request = registration("P6", "NEW");
        request.put("checkToken", check("P6", "Dengue"));
        request.put("confirmedNewEpisode", false);
        assertThat(send("POST", "/api/cases", request).statusCode()).isEqualTo(400);
        request.put("confirmedNewEpisode", true);
        request.put("disease", "Measles");
        assertThat(send("POST", "/api/cases", request).statusCode()).isEqualTo(400);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM cases WHERE pat_no = 'P6'", Integer.class)).isZero();
    }

    @Test
    void discardedEpisodeAllowsAGenuinelyNewEpisode() throws Exception {
        jdbc.update("UPDATE cases SET class = 'Discarded' WHERE case_no = 'C-001'");
        Map<String, Object> request = registration("P1", "NEW-EPISODE");
        request.put("checkToken", check("P1", "Dengue"));
        assertThat(send("POST", "/api/cases", request).statusCode()).isEqualTo(201);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM cases WHERE pat_no = 'P1'", Integer.class)).isEqualTo(2);
    }

    @ParameterizedTest
    @CsvSource({
        "2026-01-15T12:00:00, 2026-01-14",
        "2026-03-01T09:00:00, 2026-01-14"
    })
    void earlierNotificationOrRepeatedOnsetCannotCreateANewEpisode(String reportedAt, String onsetDate) throws Exception {
        Map<String, Object> request = registration("P3", "NEW-EPISODE");
        request.put("checkToken", check("P3", "Dengue"));
        request.put("reportedAt", reportedAt);
        request.put("onsetDate", onsetDate);
        assertThat(send("POST", "/api/cases", request).statusCode()).isEqualTo(409);
    }

    @Test
    void registrationCreatesCaseAndConsumesCheckWithoutAcceptingCallerIdentityOrResidence() throws Exception {
        Map<String, Object> request = registration("P6", "NEW");
        request.put("checkToken", check("P6", "Dengue"));
        request.put("caseNo", "REPLACED");
        request.put("locationId", 2);
        HttpResponse<String> response = send("POST", "/api/cases", request);
        assertThat(response.statusCode()).isEqualTo(201);
        JsonNode saved = json.readTree(response.body());
        assertThat(saved.get("caseNo").asText()).startsWith("C-").hasSize(24);
        assertThat(saved.get("locationId").asInt()).isEqualTo(1);
        assertThat(saved.get("status").asText()).isEqualTo("Open");
        assertThat(saved.get("outcome").asText()).isEqualTo("Unknown");
        assertThat(send("POST", "/api/cases", request).statusCode()).isEqualTo(400);
    }

    @Test
    void newEpisodeAllowedAfterClosedEpisodeButStaleChecksAndDuplicateFacilityReferencesFail() throws Exception {
        Map<String, Object> request = registration("P3", "N3");
        request.put("facNo", "F2");
        request.put("checkToken", check("P3", "Dengue"));
        assertThat(send("POST", "/api/cases", request).statusCode()).isEqualTo(409);
        request.put("localRef", "NEW-EPISODE");
        assertThat(send("POST", "/api/cases", request).statusCode()).isEqualTo(201);
        request = registration("P6", "STALE");
        request.put("checkToken", check("P6", "Dengue"));
        jdbc.update("UPDATE cases SET pat_no = 'P6' WHERE case_no = 'C-001'");
        assertThat(send("POST", "/api/cases", request).statusCode()).isEqualTo(409);
    }

    @Test
    void reviewedUpdatePreservesAllEpisodeIdentifiersAndResidence() throws Exception {
        Map<String, Object> request = review("Probable", "UnderReview", "Recovering");
        request.put("caseNo", "CHANGED");
        request.put("patNo", "P6");
        request.put("facNo", "F2");
        request.put("localRef", "CHANGED");
        request.put("disease", "Measles");
        request.put("reportedAt", "2026-05-01T00:00:00");
        request.put("locationId", 2);
        assertThat(send("PUT", "/api/cases/C-001", request).statusCode()).isEqualTo(200);
        jdbc.update("UPDATE patients SET location_id = 2 WHERE pat_no = 'P1'");
        JsonNode saved = getJson("/api/cases/C-001");
        assertThat(saved.get("caseNo").asText()).isEqualTo("C-001");
        assertThat(saved.get("patNo").asText()).isEqualTo("P1");
        assertThat(saved.get("facNo").asText()).isEqualTo("F1");
        assertThat(saved.get("localRef").asText()).isEqualTo("N1");
        assertThat(saved.get("disease").asText()).isEqualTo("Dengue");
        assertThat(saved.get("reportedAt").asText()).isEqualTo("2026-01-01T00:00:00");
        assertThat(saved.get("locationId").asInt()).isEqualTo(1);
        assertThat(saved.get("localityCode").asText()).isEqualTo("B1");
        assertThat(saved.get("address").asText()).isEqualTo("First Street");
        assertThat(saved.get("classification").asText()).isEqualTo("Probable");
        assertThat(saved.get("outcome").asText()).isEqualTo("Recovering");
    }

    @Test
    void updateNeedsReviewConfirmation() throws Exception {
        Map<String, Object> request = review("Confirmed", "Open", "Unknown");
        request.put("reviewed", false);
        assertThat(send("PUT", "/api/cases/C-001", request).statusCode()).isEqualTo(400);
        request.put("reviewed", true);
        assertThat(send("PUT", "/api/cases/C-001", request).statusCode()).isEqualTo(200);
        assertThat(getJson("/api/cases/C-001").get("classification").asText()).isEqualTo("Confirmed");
    }

    @ParameterizedTest
    @CsvSource({
        "Confirmed, Open, Unknown",
        "Suspected, Closed, Unknown",
        "Suspected, Open, Recovered",
        "Confirmed, Closed, Died"
    })
    void unreferencedCaseCanBeDeletedRegardlessOfClassificationStatusOrOutcome(
            String classification, String status, String outcome) throws Exception {
        assertThat(send("PUT", "/api/cases/C-001", review(classification, status, outcome)).statusCode()).isEqualTo(200);
        assertThat(send("DELETE", "/api/cases/C-001", null).statusCode()).isEqualTo(204);
        assertThat(send("GET", "/api/cases/C-001", null).statusCode()).isEqualTo(404);
    }

    @ParameterizedTest
    @ValueSource(strings = {"followups", "labtests", "admissions"})
    void caseDeletionBlockedByEveryDependentActivity(String table) throws Exception {
        if (table.equals("followups")) {
            assertThat(send("POST", "/api/followups", activity("NotReached")).statusCode()).isEqualTo(201);
        } else if (table.equals("labtests")) {
            jdbc.update("INSERT INTO labtests (case_no, test_no) VALUES ('C-001', 1)");
        } else {
            jdbc.update("INSERT INTO admissions (case_no, adm_no) VALUES ('C-001', 1)");
        }
        HttpResponse<String> response = send("DELETE", "/api/cases/C-001", null);
        assertThat(response.statusCode()).isEqualTo(409);
        assertThat(response.body()).contains("referenced");
        assertThat(getJson("/api/cases/C-001").get("caseNo").asText()).isEqualTo("C-001");
    }

    @Test
    void unlinkedCaseCanBeDeletedWithoutRequestBody() throws Exception {
        assertThat(send("DELETE", "/api/cases/C-001", null).statusCode()).isEqualTo(204);
        assertThat(send("GET", "/api/cases/C-001", null).statusCode()).isEqualTo(404);
        assertThat(send("DELETE", "/api/cases/C-001", null).statusCode()).isEqualTo(404);
    }

    @Test
    void followupCreateCorrectionAndControlledRemovalNeverRewriteCaseReview() throws Exception {
        assertThat(send("POST", "/api/followups", activity("NotReached")).statusCode()).isEqualTo(201);
        JsonNode parent = getJson("/api/cases/C-001");
        Map<String, Object> update = activity("Declined");
        assertThat(send("PUT", "/api/followups/C-001/1", update).statusCode()).isEqualTo(200);
        assertThat(getJson("/api/cases/C-001/followups").get(0).get("contact").asText()).isEqualTo("Declined");
        assertThat(send("DELETE", "/api/followups/C-001/1", Map.of("reason", "unsuccessful")).statusCode())
                .isEqualTo(400);
        assertThat(send("DELETE", "/api/followups/C-001/1", removal()).statusCode()).isEqualTo(204);
        assertThat(getJson("/api/cases/C-001")).isEqualTo(parent);
        assertThat(getJson("/api/cases/C-001/followups").size()).isZero();
    }

    @ParameterizedTest
    @ValueSource(strings = {"Reached", "NotReached", "Declined"})
    void followupFieldsRoundTripForEveryContactResultWithoutChangingTheCase(String contact) throws Exception {
        JsonNode parent = getJson("/api/cases/C-001");
        Map<String, Object> request = activity(contact);
        request.put("method", "HomeVisit");
        request.put("facNo", "F2");
        request.put("finding", "Recorded observations");
        request.put("remarks", "First attempt notes");
        request.put("nextDate", "2026-01-03");
        assertThat(send("POST", "/api/followups", request).statusCode()).isEqualTo(201);
        JsonNode saved = getJson("/api/followups/C-001/1");
        assertThat(saved.get("method").asText()).isEqualTo("HomeVisit");
        assertThat(saved.get("contact").asText()).isEqualTo(contact);
        assertThat(saved.get("finding").asText()).isEqualTo("Recorded observations");
        assertThat(saved.get("remarks").asText()).isEqualTo("First attempt notes");
        assertThat(saved.get("nextDate").asText()).isEqualTo("2026-01-03");
        assertThat(saved.get("facNo").asText()).isEqualTo("F2");
        assertThat(getJson("/api/cases/C-001")).isEqualTo(parent);

        request.put("method", "FacilityVisit");
        request.put("finding", "Corrected observations");
        request.put("remarks", "Corrected notes");
        request.put("nextDate", "2026-01-04");
        assertThat(send("PUT", "/api/followups/C-001/1", request).statusCode()).isEqualTo(200);
        saved = getJson("/api/cases/C-001/followups").get(0);
        assertThat(saved.get("method").asText()).isEqualTo("FacilityVisit");
        assertThat(saved.get("finding").asText()).isEqualTo("Corrected observations");
        assertThat(saved.get("remarks").asText()).isEqualTo("Corrected notes");
        assertThat(saved.get("nextDate").asText()).isEqualTo("2026-01-04");
        assertThat(send("DELETE", "/api/followups/C-001/1", Map.of("reason", contact)).statusCode()).isEqualTo(400);
        assertThat(getJson("/api/cases/C-001/followups").size()).isEqualTo(1);
        assertThat(getJson("/api/cases/C-001")).isEqualTo(parent);
    }

    @Test
    void followupsValidateChronologyReachedFindingAndCaseIdentity() throws Exception {
        assertThat(send("POST", "/api/followups", activity("Reached")).statusCode()).isEqualTo(400);
        Map<String, Object> request = activity("NotReached");
        request.put("attemptDate", "2025-12-31T12:00:00");
        assertThat(send("POST", "/api/followups", request).statusCode()).isEqualTo(400);
        request = activity("NotReached");
        request.put("nextDate", "2026-01-01");
        assertThat(send("POST", "/api/followups", request).statusCode()).isEqualTo(400);
        assertThat(send("POST", "/api/followups", activity("NotReached")).statusCode()).isEqualTo(201);
        request = activity("Declined");
        request.put("caseNo", "C-002");
        assertThat(send("PUT", "/api/followups/C-001/1", request).statusCode()).isEqualTo(400);
    }

    private Map<String, Object> registration(String patNo, String localRef) {
        Map<String, Object> request = new LinkedHashMap<>();
        request.put("patNo", patNo);
        request.put("facNo", "F1");
        request.put("localRef", localRef);
        request.put("disease", "Dengue");
        request.put("reportedAt", "2026-03-01T09:00:00");
        request.put("onsetDate", "2026-02-28");
        request.put("classification", "Suspected");
        request.put("confirmedNewEpisode", true);
        return request;
    }

    private Map<String, Object> review(String classification, String status, String outcome) {
        Map<String, Object> request = new LinkedHashMap<>();
        request.put("classification", classification);
        request.put("classDate", "2026-02-01");
        request.put("status", status);
        request.put("outcome", outcome);
        if (!outcome.equals("Unknown")) request.put("outDate", "2026-02-01");
        request.put("reviewed", true);
        return request;
    }

    private Map<String, Object> activity(String contact) {
        return new LinkedHashMap<>(Map.of("caseNo", "C-001", "facNo", "F1", "attemptDate", "2026-01-02T09:00:00",
                "method", "Phone", "contact", contact, "staff", "Officer Test"));
    }

    private Map<String, Object> removal() {
        return Map.of("reason", "Entered in error");
    }

    private List<String> caseReferences(JsonNode rows) {
        List<String> references = new ArrayList<>();
        for (JsonNode row : rows) {
            references.add(row.get("caseNo").asText());
        }
        return references;
    }

    private String check(String patNo, String disease) throws Exception {
        return getJson("/api/cases/check?patNo=" + patNo + "&disease=" + disease).get("token").asText();
    }

    private JsonNode getJson(String path) throws Exception {
        HttpResponse<String> response = send("GET", path, null);
        assertThat(response.statusCode()).withFailMessage(response.body()).isEqualTo(200);
        return json.readTree(response.body());
    }

    private HttpResponse<String> send(String method, String path, Object body) throws Exception {
        HttpRequest request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
                .header("Content-Type", "application/json")
                .method(method, body == null ? HttpRequest.BodyPublishers.noBody()
                        : HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body)))
                .build();
        return client.send(request, HttpResponse.BodyHandlers.ofString());
    }
}
