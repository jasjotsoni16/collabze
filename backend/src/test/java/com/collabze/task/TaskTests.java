package com.collabze.task;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import com.collabze.skill.SkillService;
import com.collabze.support.IntegrationTest;
import com.collabze.support.RecordingMailer;
import com.collabze.support.TeamFixtures;
import com.collabze.support.TestUsers;
import com.collabze.support.TestUsers.SignedInUser;
import com.jayway.jsonpath.JsonPath;
import java.time.Duration;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.awaitility.core.ThrowingRunnable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tools.jackson.databind.json.JsonMapper;

@IntegrationTest
class TaskTests {

    private static final JsonMapper JSON = JsonMapper.builder().build();

    @Autowired
    MockMvcTester mvc;

    @Autowired
    RecordingMailer mailer;

    @Autowired
    SkillService skills;

    @Autowired
    TaskService taskService;

    @Autowired
    JdbcClient jdbc;

    SignedInUser owner;
    SignedInUser arjun;
    SignedInUser outsider;
    String teamId;

    @BeforeEach
    void setUp() {
        TestUsers users = new TestUsers(mvc, mailer);
        owner = users.signUp();
        arjun = users.signUp();
        outsider = users.signUp();
        teamId = new TeamFixtures(mvc, skills).team(owner, arjun);
    }

    @Test
    void membersAddTasksWithConsecutiveNumbersAndOutsidersGet404() {
        assertThat(create(owner, "Sketch the schema", null)).hasStatus(HttpStatus.CREATED).bodyJson()
                .hasPathSatisfying("$.number", v -> assertThat(v).isEqualTo(1))
                .hasPathSatisfying("$.status", v -> assertThat(v).isEqualTo("TODO"))
                .hasPathSatisfying("$.version", v -> assertThat(v).isEqualTo(0))
                .hasPathSatisfying("$.createdBy.username", v -> assertThat(v).isEqualTo(owner.username()));
        Map<String, Object> second = task("  Write the API  ");
        second.put("description", "   ");
        second.put("status", "IN_PROGRESS");
        second.put("assigneeId", arjun.id());
        second.put("dueDate", "2026-12-20");
        assertThat(post(tasksUri(), arjun, second)).hasStatus(HttpStatus.CREATED).bodyJson()
                .hasPathSatisfying("$.number", v -> assertThat(v).isEqualTo(2))
                .hasPathSatisfying("$.title", v -> assertThat(v).isEqualTo("Write the API"))
                .hasPathSatisfying("$.description", v -> assertThat(v).isNull())
                .hasPathSatisfying("$.assignee.username", v -> assertThat(v).isEqualTo(arjun.username()))
                .hasPathSatisfying("$.dueDate", v -> assertThat(v).isEqualTo("2026-12-20"));
        create(owner, "Pick a name", null);

        assertThat(get(tasksUri(), arjun)).hasStatusOk().bodyJson()
                .hasPathSatisfying("$[?(@.status == 'TODO')].number", v -> assertThat(v).asList().containsExactly(1, 3));
        assertThat(TestUsers.bodyOf(get(tasksUri(), arjun))).doesNotContain(owner.email());

        String id = id(create(owner, "Members only", null));
        assertThat(get(tasksUri(), outsider)).hasStatus(HttpStatus.NOT_FOUND);
        assertThat(create(outsider, "Sneaky", null)).hasStatus(HttpStatus.NOT_FOUND);
        assertThat(update(id, outsider, 0, task("Sneaky"))).hasStatus(HttpStatus.NOT_FOUND);
        assertThat(move(id, outsider, 0, "DONE", null, null)).hasStatus(HttpStatus.NOT_FOUND);
        assertThat(delete(id, outsider)).hasStatus(HttpStatus.NOT_FOUND);
        // A task id from another team is not found either.
        String otherTeam = new TeamFixtures(mvc, skills).team(outsider, new TestUsers(mvc, mailer).signUp());
        assertThat(get("/api/v1/teams/" + otherTeam + "/tasks", outsider)).bodyJson()
                .hasPathSatisfying("$", v -> assertThat(v).asList().isEmpty());
        assertThat(mvc.patch().uri("/api/v1/teams/" + otherTeam + "/tasks/" + id)
                .header(HttpHeaders.AUTHORIZATION, outsider.bearer()).contentType(MediaType.APPLICATION_JSON)
                .content(JSON.writeValueAsString(withVersion(task("Cross-team"), 0))).exchange())
                .hasStatus(HttpStatus.NOT_FOUND);
    }

    @Test
    void validationAndAssigneesMustBeOnTheTeam() {
        assertThat(create(owner, "   ", null)).hasStatus(HttpStatus.BAD_REQUEST).bodyJson()
                .extractingPath("$.errors[0].field").isEqualTo("title");
        assertThat(create(owner, "x".repeat(201), null)).hasStatus(HttpStatus.BAD_REQUEST);
        assertThat(create(owner, "Give it to a stranger", outsider.id())).hasStatus(HttpStatus.BAD_REQUEST).bodyJson()
                .extractingPath("$.errors[0].field").isEqualTo("assigneeId");
    }

    @Test
    void hundredParallelCreationsGetHundredUniqueNumbers() throws Exception {
        UUID team = UUID.fromString(teamId);
        ExecutorService pool = Executors.newFixedThreadPool(16);
        try {
            List<Future<TaskView>> futures = new ArrayList<>();
            for (int i = 0; i < 100; i++) {
                SignedInUser who = i % 2 == 0 ? owner : arjun;
                TaskDraft draft = new TaskDraft("Parallel " + i, null, null, null);
                futures.add(pool.submit(() -> taskService.create(team, who.id(), draft, TaskStatus.TODO)));
            }
            List<Integer> numbers = new ArrayList<>();
            for (Future<TaskView> future : futures) {
                numbers.add(future.get().number());
            }
            assertThat(numbers).doesNotHaveDuplicates().hasSize(100)
                    .containsExactlyInAnyOrderElementsOf(java.util.stream.IntStream.rangeClosed(1, 100).boxed().toList());
        } finally {
            pool.shutdownNow();
        }
        assertThat(jdbc.sql("select task_seq from teams where id = :id").param("id", team).query(Integer.class).single())
                .isEqualTo(100);
        assertThat(create(owner, "After the rush", null)).bodyJson()
                .hasPathSatisfying("$.number", v -> assertThat(v).isEqualTo(101));
    }

    @Test
    void aStaleUpdateOrMoveIsRejectedWith409() {
        String id = id(create(owner, "Draft the README", null));
        assertThat(update(id, owner, 0, task("Draft the README with setup steps"))).hasStatusOk().bodyJson()
                .hasPathSatisfying("$.version", v -> assertThat(v).isEqualTo(1));

        // Arjun still has version 0 open.
        assertThat(update(id, arjun, 0, task("Draft the readme"))).hasStatus(HttpStatus.CONFLICT).bodyJson()
                .hasPathSatisfying("$.code", v -> assertThat(v).isEqualTo("stale_version"))
                .hasPathSatisfying("$.detail", v -> assertThat(v).asString().contains("#1"));
        assertThat(move(id, arjun, 0, "DONE", null, null)).hasStatus(HttpStatus.CONFLICT).bodyJson()
                .extractingPath("$.code").isEqualTo("stale_version");
        assertThat(get(tasksUri(), arjun)).bodyJson()
                .hasPathSatisfying("$[0].title", v -> assertThat(v).isEqualTo("Draft the README with setup steps"))
                .hasPathSatisfying("$[0].status", v -> assertThat(v).isEqualTo("TODO"));

        // With the latest version it goes through.
        assertThat(update(id, arjun, 1, withStatus(task("Draft the readme"), "IN_PROGRESS"))).hasStatusOk().bodyJson()
                .hasPathSatisfying("$.status", v -> assertThat(v).isEqualTo("IN_PROGRESS"))
                .hasPathSatisfying("$.version", v -> assertThat(v).isEqualTo(2));
    }

    @Test
    void movesReorderWithinAndAcrossColumnsTouchingOneRow() {
        String a = id(create(owner, "A", null));
        String b = id(create(owner, "B", null));
        String c = id(create(owner, "C", null));
        assertThat(column("TODO")).containsExactly("A", "B", "C");

        // C to the top of To do.
        assertThat(move(c, arjun, 0, "TODO", null, a)).hasStatusOk();
        assertThat(column("TODO")).containsExactly("C", "A", "B");
        // B between C and A.
        move(b, arjun, 0, "TODO", c, a);
        assertThat(column("TODO")).containsExactly("C", "B", "A");
        // A to an empty Done column, then C below it.
        move(a, owner, 0, "DONE", null, null);
        move(c, owner, 1, "DONE", a, null);
        assertThat(column("TODO")).containsExactly("B");
        assertThat(column("DONE")).containsExactly("A", "C");
        // C above A, using a stale neighbour that has since left the column: still lands in the right column.
        move(c, owner, 2, "DONE", b, a);
        assertThat(column("DONE")).containsExactly("C", "A");
        // Only the moved rows changed version.
        assertThat(get(tasksUri(), owner)).bodyJson()
                .hasPathSatisfying("$[?(@.title == 'B')].version", v -> assertThat(v).asList().containsExactly(1));
    }

    @Test
    void assigningNotifiesTheAssigneeAndTheLogRecordsTheBoard() {
        String id = id(create(owner, "Set up CI", null));
        // Assigning yourself notifies no one.
        update(id, owner, 0, withAssignee(task("Set up CI"), owner.id()));
        update(id, owner, 1, withAssignee(task("Set up CI"), arjun.id()));
        eventually(() -> assertThat(get("/api/v1/me/notifications", arjun)).bodyJson()
                .hasPathSatisfying("$.items[0].type", v -> assertThat(v).isEqualTo("TASK_ASSIGNED"))
                .hasPathSatisfying("$.items[0].actor.username", v -> assertThat(v).isEqualTo(owner.username()))
                .hasPathSatisfying("$.items[0].payload.number", v -> assertThat(v).isEqualTo("1"))
                .hasPathSatisfying("$.items[0].payload.title", v -> assertThat(v).isEqualTo("Set up CI"))
                .hasPathSatisfying("$.items[0].payload.teamId", v -> assertThat(v).isEqualTo(teamId)));

        move(id, arjun, 2, "DONE", null, null);
        // Members delete only their own tasks; the owner may delete any.
        assertThat(delete(id, arjun)).hasStatus(HttpStatus.FORBIDDEN).bodyJson()
                .extractingPath("$.code").isEqualTo("not_task_creator");
        assertThat(delete(id, owner)).hasStatus(HttpStatus.NO_CONTENT);
        assertThat(delete(id, owner)).hasStatus(HttpStatus.NOT_FOUND);

        eventually(() -> assertThat(activityTypes()).contains("TASK_CREATED", "TASK_ASSIGNED", "TASK_STATUS_CHANGED",
                "TASK_DELETED"));
        settled();
        // One TASK_ASSIGNED notification only (not for the self-assignment, which went to the owner).
        List<String> ownerTypes = JsonPath.read(TestUsers.bodyOf(get("/api/v1/me/notifications", owner)),
                "$.items[*].type");
        assertThat(ownerTypes).doesNotContain("TASK_ASSIGNED");
    }

    @Test
    void assigningWhileAddingIsOneLogEntryButStillNotifies() {
        create(owner, "Record the demo", arjun.id());
        eventually(() -> assertThat(get("/api/v1/me/notifications", arjun)).bodyJson()
                .hasPathSatisfying("$.items[0].type", v -> assertThat(v).isEqualTo("TASK_ASSIGNED")));
        settled();
        assertThat(get("/api/v1/teams/" + teamId + "/activity", owner)).bodyJson()
                .hasPathSatisfying("$.items[0].type", v -> assertThat(v).isEqualTo("TASK_CREATED"))
                .hasPathSatisfying("$.items[0].subject.username", v -> assertThat(v).isEqualTo(arjun.username()));
        assertThat(activityTypes()).doesNotContain("TASK_ASSIGNED");
    }

    @Test
    void aDepartingMembersTasksBecomeUnassigned() {
        Map<String, Object> mine = task("Arjun's task");
        mine.put("assigneeId", arjun.id());
        String id = id(post(tasksUri(), owner, mine));
        assertThat(post("/api/v1/teams/" + teamId + "/leave", arjun, null)).hasStatus(HttpStatus.NO_CONTENT);
        eventually(() -> assertThat(get(tasksUri(), owner)).bodyJson()
                .hasPathSatisfying("$[0].assignee", v -> assertThat(v).isNull()));
        assertThat(get(tasksUri(), owner)).bodyJson().hasPathSatisfying("$[0].id", v -> assertThat(v).isEqualTo(id));
    }

    // --- helpers ---

    String tasksUri() {
        return "/api/v1/teams/" + teamId + "/tasks";
    }

    static Map<String, Object> task(String title) {
        Map<String, Object> body = new HashMap<>();
        body.put("title", title);
        return body;
    }

    static Map<String, Object> withVersion(Map<String, Object> body, long version) {
        body.put("version", version);
        return body;
    }

    static Map<String, Object> withStatus(Map<String, Object> body, String status) {
        body.put("status", status);
        return body;
    }

    static Map<String, Object> withAssignee(Map<String, Object> body, UUID assigneeId) {
        body.put("assigneeId", assigneeId);
        return body;
    }

    MvcTestResult create(SignedInUser user, String title, UUID assigneeId) {
        Map<String, Object> body = task(title);
        body.put("assigneeId", assigneeId);
        return post(tasksUri(), user, body);
    }

    MvcTestResult update(String taskId, SignedInUser user, long version, Map<String, Object> body) {
        return mvc.patch().uri(tasksUri() + "/" + taskId)
                .header(HttpHeaders.AUTHORIZATION, user.bearer()).contentType(MediaType.APPLICATION_JSON)
                .content(JSON.writeValueAsString(withVersion(body, version))).exchange();
    }

    MvcTestResult move(String taskId, SignedInUser user, long version, String status, String previousId, String nextId) {
        Map<String, Object> body = new HashMap<>();
        body.put("version", version);
        body.put("status", status);
        body.put("previousId", previousId);
        body.put("nextId", nextId);
        return post(tasksUri() + "/" + taskId + "/move", user, body);
    }

    MvcTestResult delete(String taskId, SignedInUser user) {
        return mvc.delete().uri(tasksUri() + "/" + taskId).header(HttpHeaders.AUTHORIZATION, user.bearer()).exchange();
    }

    List<String> column(String status) {
        return JsonPath.read(TestUsers.bodyOf(get(tasksUri(), owner)), "$[?(@.status == '" + status + "')].title");
    }

    List<String> activityTypes() {
        return JsonPath.read(TestUsers.bodyOf(get("/api/v1/teams/" + teamId + "/activity", owner)), "$.items[*].type");
    }

    static void eventually(ThrowingRunnable assertion) {
        await().atMost(Duration.ofSeconds(20)).pollInterval(Duration.ofMillis(200)).untilAsserted(assertion);
    }

    void settled() {
        // Lists what is left, so a failure names the listener and event instead of a bare count.
        eventually(() -> assertThat(jdbc.sql("""
                        select listener_id || ' <- ' || event_type || ' (attempts '
                               || coalesce(completion_attempts, 0) || ', status ' || coalesce(status, '?') || ')'
                        from event_publication""").query(String.class).list())
                .isEmpty());
    }

    static String id(MvcTestResult result) {
        return JsonPath.read(TestUsers.bodyOf(result), "$.id");
    }

    MvcTestResult post(String uri, SignedInUser user, Object body) {
        var request = mvc.post().uri(uri).header(HttpHeaders.AUTHORIZATION, user.bearer());
        return body == null ? request.exchange()
                : request.contentType(MediaType.APPLICATION_JSON).content(JSON.writeValueAsString(body)).exchange();
    }

    MvcTestResult get(String uri, SignedInUser user) {
        return mvc.get().uri(uri).header(HttpHeaders.AUTHORIZATION, user.bearer()).exchange();
    }
}
