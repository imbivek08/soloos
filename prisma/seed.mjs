import { PrismaClient } from "@prisma/client";
import { hashPassword } from "better-auth/crypto";

const prisma = new PrismaClient();

function localDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

const demoEmail = (process.env.SEED_USER_EMAIL ?? "demo@soloos.dev").trim().toLowerCase();
const demoPassword = process.env.SEED_USER_PASSWORD ?? "soloos-demo-password";
const demoName = process.env.SEED_USER_NAME ?? "Demo Builder";

async function ensureDemoUser() {
  let user = await prisma.user.findUnique({ where: { email: demoEmail } });
  let created = false;

  if (!user) {
    user = await prisma.user.create({
      data: {
        name: demoName,
        email: demoEmail,
        emailVerified: true
      }
    });
    created = true;
  }

  const credentialAccount = await prisma.account.findFirst({
    where: { userId: user.id, providerId: "credential" }
  });

  if (!credentialAccount) {
    await prisma.account.create({
      data: {
        accountId: user.id,
        providerId: "credential",
        userId: user.id,
        password: await hashPassword(demoPassword)
      }
    });
  }

  return { user, created };
}

async function seedWorkspace(user) {
  const existing = await prisma.project.findFirst({
    where: { userId: user.id, name: "SoloOS" }
  });

  if (existing) {
    console.log("Seed data already present (found project \"SoloOS\"); skipping sample records.");
    return false;
  }

  const soloos = await prisma.project.create({
    data: {
      name: "SoloOS",
      description: "A calm workspace for building in public: projects, work sessions, and content in one place.",
      repoUrl: "https://github.com/example/soloos",
      kind: "PERSONAL",
      status: "ACTIVE",
      userId: user.id
    }
  });

  const portfolio = await prisma.project.create({
    data: {
      name: "Portfolio refresh",
      description: "Turn shipped projects into short, concrete case studies.",
      repoUrl: "https://github.com/example/portfolio",
      kind: "FREELANCE",
      clientName: "Northwind Studio",
      status: "ACTIVE",
      userId: user.id
    }
  });

  await prisma.task.createMany({
    data: [
      {
        title: "Draft the weekly build log",
        description: "Summarize what shipped and what I learned.",
        status: "IN_PROGRESS",
        priority: 1,
        projectId: soloos.id,
        userId: user.id
      },
      {
        title: "Record a two-minute demo walkthrough",
        description: "Show quick capture and the journal-to-content flow.",
        status: "TODO",
        priority: 2,
        projectId: soloos.id,
        userId: user.id
      },
      {
        title: "Publish the first short video",
        description: "Use the draft linked from the latest work session.",
        status: "TODO",
        priority: 3,
        projectId: soloos.id,
        userId: user.id
      },
      {
        title: "Refresh case study layout",
        description: "Lead with the outcome, then show the build notes.",
        status: "DONE",
        priority: 2,
        projectId: portfolio.id,
        userId: user.id,
        completedAt: new Date()
      },
      {
        title: "Write project one-liners",
        description: "One clear sentence per project for the home page.",
        status: "TODO",
        priority: 3,
        projectId: portfolio.id,
        userId: user.id
      }
    ]
  });

  const workSession = await prisma.workSession.create({
    data: {
      summary: "Turned a work session into a content draft",
      details:
        "Added editing for projects, tasks, journal entries, and content ideas, then wired journal sessions into the content pipeline.",
      learnings: "The fastest content ideas come from real fixes and decisions, not brainstorming sessions.",
      blockers: "Need a sharper opening hook before recording.",
      category: "BUILD",
      durationMin: 45,
      startedAt: new Date(),
      projectId: soloos.id,
      userId: user.id
    }
  });

  await prisma.contentIdea.createMany({
    data: [
      {
        title: "Why I log every build session",
        source: workSession.details,
        angle: "Show the messy middle of building, not just the shipped result.",
        format: "SHORT_VIDEO",
        status: "DRAFT",
        draft:
          "Most people only share the launch. Here is the messy middle: what I tried, what broke, and the small decisions that moved the work forward.",
        platform: "YouTube",
        workSessionId: workSession.id,
        userId: user.id
      },
      {
        title: "Three lessons from my first solo sprint",
        source: "Weekly review notes",
        angle: "Keep the scope small enough to finish and capture learnings while fresh.",
        format: "TEXT_POST",
        status: "IDEA",
        userId: user.id
      },
      {
        title: "How I turned a build session into a post",
        source: workSession.details,
        angle: "Show the exact journal-to-draft loop without skipping the human edit.",
        format: "TEXT_POST",
        status: "PUBLISHED",
        platform: "Blog",
        publishedUrl: "https://example.com/blog/build-session-to-post",
        publishedAt: new Date(),
        workSessionId: workSession.id,
        userId: user.id
      }
    ]
  });

  const today = localDateKey();
  await prisma.dailyPlanItem.createMany({
    data: [
      {
        title: "Outline the next SoloOS milestone",
        area: "PERSONAL",
        date: today,
        status: "TODO",
        projectId: soloos.id,
        userId: user.id
      },
      {
        title: "Polish the case study layout",
        area: "FREELANCE",
        date: today,
        status: "DONE",
        completedAt: new Date(),
        projectId: portfolio.id,
        userId: user.id
      },
      {
        title: "Practice nested Prisma writes",
        area: "LEARNING",
        date: today,
        status: "TODO",
        userId: user.id
      },
      {
        title: "Read one chapter of Shape Up",
        area: "READING",
        date: today,
        status: "TODO",
        resourceUrl: "https://basecamp.com/shapeup",
        userId: user.id
      },
      {
        title: "Write a short reflection on solo work",
        area: "WRITING",
        date: today,
        status: "TODO",
        userId: user.id
      },
      {
        title: "Draft the weekly build log",
        area: "CONTENT",
        date: today,
        status: "TODO",
        userId: user.id
      }
    ]
  });

  await prisma.learningItem.createMany({
    data: [
      {
        title: "Prisma nested writes",
        notes: "Connect plan blocks to projects without extra queries.",
        resourceUrl: "https://www.prisma.io/docs",
        nextAction: "Refactor plan item creation with a nested connect",
        status: "LEARNING",
        userId: user.id
      },
      {
        title: "Postgres index basics",
        notes: "Keep date-filtered plan queries fast as history grows.",
        resourceUrl: "https://www.postgresql.org/docs/current/indexes.html",
        nextAction: "Check the query plan for plan items by date",
        status: "PRACTICING",
        userId: user.id
      },
      {
        title: "Writing small changelogs",
        notes: "Short, concrete notes make weekly review easier.",
        resourceUrl: "https://keepachangelog.com/en/1.1.0/",
        nextAction: "Add a changelog section to the next work session",
        status: "PLANNED",
        userId: user.id
      },
      {
        title: "React composition patterns",
        notes: "Keep client forms small and reusable.",
        nextAction: "Extract shared form fields from the plan page",
        status: "COMPLETED",
        completedAt: new Date(),
        userId: user.id
      }
    ]
  });

  return true;
}

async function main() {
  const { user, created } = await ensureDemoUser();
  const seeded = await seedWorkspace(user);

  console.log(`Demo user: ${user.email}${created ? " (created)" : " (existing)"}`);
  if (created) console.log(`Demo password: ${demoPassword}`);
  if (seeded) {
    console.log(
      "Seeded 2 projects (personal + freelance), 5 tasks, 1 work session, 3 content ideas (1 published), 6 plan blocks, and 4 learning items (1 completed)."
    );
  }
}

main()
  .catch(error => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
