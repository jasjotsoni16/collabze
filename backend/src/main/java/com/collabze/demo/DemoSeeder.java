package com.collabze.demo;

import com.collabze.application.ApplicationService;
import com.collabze.chat.ChatService;
import com.collabze.idea.IdeaDetail;
import com.collabze.idea.IdeaDraft;
import com.collabze.idea.IdeaDraft.RoleDraft;
import com.collabze.idea.IdeaService;
import com.collabze.idea.IdeaStage;
import com.collabze.idea.IdeaStatus;
import com.collabze.skill.SkillService;
import com.collabze.skill.SkillView;
import com.collabze.task.TaskDraft;
import com.collabze.task.TaskService;
import com.collabze.task.TaskStatus;
import com.collabze.team.TeamService;
import com.collabze.user.SkillLevel;
import com.collabze.user.UserAccount;
import com.collabze.user.UserService;
import com.collabze.user.UserService.NewUser;
import com.collabze.user.UserService.ProfileUpdate;
import com.collabze.user.UserService.SkillChoice;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Seeds the shared demo account and a small community around it, through the same services members use, so the
 * data obeys every rule and produces real notifications, teams, chat and activity.
 * <p>
 * Every seeded account has an address under {@link UserAccount#DEMO_DOMAIN} and an unusable random password:
 * nobody can sign in as a sample member, and visitors reach the shared account only through "Try the demo".
 * Sample bios say they are sample profiles.
 */
@Service
public class DemoSeeder {

    private final UserService users;
    private final SkillService skills;
    private final IdeaService ideas;
    private final ApplicationService applications;
    private final TeamService teams;
    private final ChatService chat;
    private final TaskService tasks;
    private final PasswordEncoder passwordEncoder;
    private final Clock clock;
    private final SecureRandom random = new SecureRandom();

    DemoSeeder(UserService users, SkillService skills, IdeaService ideas, ApplicationService applications,
            TeamService teams, ChatService chat, TaskService tasks, PasswordEncoder passwordEncoder, Clock clock) {
        this.users = users;
        this.skills = skills;
        this.ideas = ideas;
        this.applications = applications;
        this.teams = teams;
        this.chat = chat;
        this.tasks = tasks;
        this.passwordEncoder = passwordEncoder;
        this.clock = clock;
    }

    /** @return false when the demo account already exists (nothing is changed) */
    @Transactional
    public boolean seed() {
        if (users.findByEmail(UserAccount.DEMO_EMAIL).isPresent()) {
            return false;
        }
        Map<String, UUID> skill = skills.findBySlugs(List.of("react", "typescript", "tailwind-css", "figma",
                        "ui-design", "ux-research", "prototyping", "java", "spring-boot", "postgresql",
                        "rest-api-design", "websockets", "python", "fastapi", "machine-learning", "pandas",
                        "llm-apps", "flutter", "dart", "firebase", "go", "linux", "testing-qa", "nodejs",
                        "react-native", "web-accessibility"))
                .stream().collect(Collectors.toMap(SkillView::slug, SkillView::id));
        Function<String, UUID> id = slug -> {
            UUID found = skill.get(slug);
            if (found == null) {
                throw new IllegalStateException("Unknown skill " + slug);
            }
            return found;
        };

        UUID you = person("demo", "Sam (demo)", "Europe/London", 6,
                "This is the shared demo account: other visitors use it too, so anything you change here is "
                        + "public. Sign up for your own account to post ideas for real.",
                levels(id, "react", "ADVANCED", "typescript", "INTERMEDIATE", "tailwind-css", "INTERMEDIATE",
                        "figma", "BEGINNER"));
        UUID priya = person("priya_nair", "Priya Nair", "Asia/Kolkata", 8,
                sample("Backend developer who likes boring, reliable APIs and well-named tables."),
                levels(id, "java", "ADVANCED", "spring-boot", "ADVANCED", "postgresql", "INTERMEDIATE",
                        "rest-api-design", "INTERMEDIATE"));
        UUID lena = person("lena_hoffmann", "Lena Hoffmann", "Europe/Berlin", 5,
                sample("Product designer. I sketch on paper first and test with five people before polishing."),
                levels(id, "figma", "ADVANCED", "ui-design", "ADVANCED", "ux-research", "INTERMEDIATE",
                        "prototyping", "INTERMEDIATE"));
        UUID kwame = person("kwame_mensah", "Kwame Mensah", "Africa/Accra", 6,
                sample("Data person moving into ML engineering. Happiest with a notebook and a messy dataset."),
                levels(id, "python", "ADVANCED", "fastapi", "INTERMEDIATE", "machine-learning", "INTERMEDIATE",
                        "pandas", "ADVANCED"));
        UUID marco = person("marco_ferri", "Marco Ferri", "Europe/Rome", 4,
                sample("Mobile developer. I build Flutter apps for my university's student groups."),
                levels(id, "flutter", "ADVANCED", "dart", "ADVANCED", "firebase", "INTERMEDIATE"));
        UUID yuki = person("yuki_tanaka", "Yuki Tanaka", "Asia/Tokyo", 6,
                sample("Go and Linux tinkerer. I like small tools that do one thing well."),
                levels(id, "go", "ADVANCED", "linux", "INTERMEDIATE", "testing-qa", "INTERMEDIATE"));
        UUID diego = person("diego_alvarez", "Diego Álvarez", "America/Mexico_City", 5,
                sample("Full-stack JavaScript developer, learning mobile with React Native."),
                levels(id, "nodejs", "ADVANCED", "typescript", "INTERMEDIATE", "react-native", "INTERMEDIATE",
                        "postgresql", "BEGINNER"));

        // 1. Your team: an idea in progress with two teammates, a conversation and a board.
        IdeaDetail sprint = ideas.create(you, new IdeaDraft(
                "Study Sprint",
                "Shared focus timers for study groups: start a 25-minute sprint together, see who is in, and keep "
                        + "a streak going through exam season.",
                "Plan: a Spring Boot API with live presence over WebSockets, a React web app first, mobile later. "
                        + "We meet on Fridays at 18:00 UTC for a short demo of whatever works.",
                IdeaStage.PROTOTYPE, "Frontend developer", List.of(id.apply("react"), id.apply("typescript")),
                List.of(new RoleDraft(null, "Backend developer", "Sprints, presence and streaks API.", 1,
                                List.of(id.apply("spring-boot"), id.apply("postgresql"))),
                        new RoleDraft(null, "Product designer", "Timer screen and the streak view.", 1,
                                List.of(id.apply("figma"), id.apply("ui-design")))),
                List.of(id.apply("react"), id.apply("spring-boot"), id.apply("postgresql"), id.apply("websockets")),
                6, 8, 0, 6));
        acceptInto(sprint, priya, "Backend developer",
                "I have built two Spring Boot APIs with WebSockets and would love to own presence and streaks.");
        acceptInto(sprint, lena, "Product designer",
                "Study timers are a fun design problem. I can start with the timer screen this week.");
        ideas.changeStatus(sprint.id(), you, IdeaStatus.IN_PROGRESS);
        UUID sprintTeam = teams.teamIdForIdea(sprint.id()).orElseThrow();

        chat.send(sprintTeam, priya, "Pushed the first version of the sprint API: create, join and end a sprint.");
        chat.send(sprintTeam, lena, "Nice! The timer screen is in Figma now, I linked it in task #3.");
        chat.send(sprintTeam, you, "Looks great. Could we show who is in the sprint as small avatars around the timer?");
        chat.send(sprintTeam, lena, "Yes, I'll try that in the next version.");
        chat.send(sprintTeam, priya, "Presence will come from the WebSocket session, so it updates live.");
        chat.send(sprintTeam, you, "Perfect. Let's show it to the study group on Friday.");

        LocalDate today = LocalDate.now(clock);
        tasks.create(sprintTeam, you, new TaskDraft("Pick a name and write the one-line pitch", null, you, null),
                TaskStatus.DONE);
        tasks.create(sprintTeam, priya, new TaskDraft("Sprint API: create, join and end",
                "REST endpoints plus a push to everyone in the sprint when it ends.", priya, null), TaskStatus.DONE);
        tasks.create(sprintTeam, lena, new TaskDraft("Timer screen design",
                "Big countdown, who is in, and a calm end-of-sprint state.", lena, today.plusDays(2)),
                TaskStatus.IN_PROGRESS);
        tasks.create(sprintTeam, you, new TaskDraft("Web timer with a live countdown", null, you, today.plusDays(4)),
                TaskStatus.IN_PROGRESS);
        tasks.create(sprintTeam, priya, new TaskDraft("Show who is in the sprint", null, priya, today.plusDays(7)),
                TaskStatus.TODO);
        tasks.create(sprintTeam, you, new TaskDraft("Streaks: count days with at least one sprint", null, null, null),
                TaskStatus.TODO);

        // 2. Your second idea, still recruiting, with an application waiting for your answer.
        IdeaDetail remix = ideas.create(you, new IdeaDraft(
                "Recipe Remix",
                "Paste a recipe, say what is in your fridge, and get swaps that keep the dish working.",
                "First version: a web form and an API that asks a language model for swaps, then checks them "
                        + "against a small table of safe substitutions.",
                IdeaStage.IDEA, "Frontend developer", List.of(id.apply("react")),
                List.of(new RoleDraft(null, "ML engineer", "Prompting, evaluation and the substitution table.", 1,
                                List.of(id.apply("python"), id.apply("llm-apps"))),
                        new RoleDraft(null, "Backend developer", "A small API in front of the model.", 1,
                                List.of(id.apply("fastapi")))),
                List.of(id.apply("react"), id.apply("python"), id.apply("fastapi")),
                4, 6, null, null));
        applications.apply(kwame, remix.id(), roleId(remix, "ML engineer"),
                "I have evaluated LLM outputs at work and would like to build the substitution checks.");

        // 3. Ideas from others: one you applied to, some that match your skills.
        IdeaDetail lostFound = ideas.create(marco, new IdeaDraft(
                "Campus Lost & Found",
                "A mobile app for posting and claiming lost items on campus, with photos and a safe hand-over spot.",
                "",
                IdeaStage.PROTOTYPE, "Flutter developer", List.of(id.apply("flutter"), id.apply("dart")),
                List.of(new RoleDraft(null, "Web admin developer", "A small React panel for the campus desk.", 1,
                                List.of(id.apply("react"), id.apply("typescript"))),
                        new RoleDraft(null, "Backend developer", "Firebase rules and image storage.", 1,
                                List.of(id.apply("firebase")))),
                List.of(id.apply("flutter"), id.apply("firebase"), id.apply("react")),
                4, 10, -1, 3));
        applications.apply(you, lostFound.id(), roleId(lostFound, "Web admin developer"),
                "I build React admin screens at work and can have the campus desk panel ready in a few weeks.");

        ideas.create(lena, new IdeaDraft(
                "Contrast Checker for Design Tokens",
                "Paste your design tokens and see every colour pair checked against WCAG contrast, with the nearest "
                        + "passing shade suggested.",
                "",
                IdeaStage.IDEA, "Product designer", List.of(id.apply("ui-design"), id.apply("figma")),
                List.of(new RoleDraft(null, "Frontend developer", "Parsing tokens and the results table.", 2,
                        List.of(id.apply("react"), id.apply("typescript"), id.apply("web-accessibility")))),
                List.of(id.apply("react"), id.apply("typescript")),
                3, 4, -1, 3));

        ideas.create(kwame, new IdeaDraft(
                "Bus Arrival Predictor",
                "Arrival times for cities without live bus tracking, predicted from riders' check-ins at stops.",
                "",
                IdeaStage.IDEA, "ML engineer", List.of(id.apply("python"), id.apply("machine-learning")),
                List.of(new RoleDraft(null, "Mobile developer", "A check-in app that works on slow phones.", 1,
                                List.of(id.apply("flutter"))),
                        new RoleDraft(null, "Backend developer", "Check-in API and the prediction service.", 1,
                                List.of(id.apply("fastapi"), id.apply("postgresql")))),
                List.of(id.apply("python"), id.apply("fastapi"), id.apply("flutter")),
                5, 12, -1, 2));

        ideas.create(diego, new IdeaDraft(
                "Pickup Football Organiser",
                "Find a five-a-side game near you tonight, or fill the last spots in yours.",
                "",
                IdeaStage.IDEA, "Full-stack developer", List.of(id.apply("nodejs"), id.apply("react-native")),
                List.of(new RoleDraft(null, "Product designer", "Booking flow and the game card.", 1,
                                List.of(id.apply("figma"), id.apply("ux-research"))),
                        new RoleDraft(null, "Frontend developer", "A web version for organisers.", 1,
                                List.of(id.apply("react")))),
                List.of(id.apply("react-native"), id.apply("nodejs"), id.apply("postgresql")),
                4, 8, -7, -5));

        // 4. A shipped project: credit on both members' profiles.
        IdeaDetail tracker = ideas.create(yuki, new IdeaDraft(
                "Side-project Time Tracker",
                "A tiny CLI that logs time per project from your git commits and prints a weekly summary.",
                "Go CLI plus a small web page that shows the weekly chart.",
                IdeaStage.BUILDING, "Go developer", List.of(id.apply("go"), id.apply("linux")),
                List.of(new RoleDraft(null, "Web developer", "The weekly chart page.", 1,
                        List.of(id.apply("nodejs"), id.apply("typescript")))),
                List.of(id.apply("go"), id.apply("typescript")),
                3, 4, -6, 9));
        acceptInto(tracker, diego, "Web developer",
                "I can build the weekly chart page and help test the CLI on macOS.");
        ideas.changeStatus(tracker.id(), yuki, IdeaStatus.SHIPPED);
        return true;
    }

    private UUID person(String username, String displayName, String timezone, int hoursPerWeek, String bio,
            List<SkillChoice> skillChoices) {
        // The shared account has the well-known address; sample members get one from their username.
        String email = username.equals("demo") ? UserAccount.DEMO_EMAIL : username + "@" + UserAccount.DEMO_DOMAIN;
        byte[] secret = new byte[24];
        random.nextBytes(secret);
        UserAccount account = users.create(new NewUser(email, username, displayName,
                passwordEncoder.encode(Base64.getEncoder().encodeToString(secret))));
        users.markEmailVerified(account.id());
        users.completeOnboarding(account.id(), timezone, hoursPerWeek);
        users.updateProfile(account.id(), new ProfileUpdate(displayName, bio, null, null));
        users.replaceSkills(account.id(), skillChoices);
        return account.id();
    }

    private static String sample(String bio) {
        return bio + " (Sample profile in the Collabze demo.)";
    }

    private static List<SkillChoice> levels(Function<String, UUID> id, String... slugAndLevel) {
        List<SkillChoice> choices = new ArrayList<>();
        for (int i = 0; i < slugAndLevel.length; i += 2) {
            choices.add(new SkillChoice(id.apply(slugAndLevel[i]), SkillLevel.valueOf(slugAndLevel[i + 1])));
        }
        return choices;
    }

    private void acceptInto(IdeaDetail idea, UUID applicant, String roleTitle, String note) {
        UUID application = applications.apply(applicant, idea.id(), roleId(idea, roleTitle), note).id();
        applications.accept(application, idea.owner().id());
    }

    private static UUID roleId(IdeaDetail idea, String title) {
        return idea.roles().stream().filter(role -> role.title().equals(title)).findFirst().orElseThrow().id();
    }
}
