import { prisma } from "@/lib/db";
import { PageHeader } from "@/components/ui";
import { TodoView, TaskLite } from "@/components/TodoView";

export const dynamic = "force-dynamic";

export default async function TodoPage() {
  const tasks = await prisma.task.findMany({ orderBy: { createdAt: "desc" } });
  const rows: TaskLite[] = tasks.map((t) => ({
    id: t.id, title: t.title, done: t.done, priority: t.priority,
    dueDate: t.dueDate ? t.dueDate.toISOString() : null,
  }));
  const open = rows.filter((r) => !r.done).length;

  return (
    <div>
      <PageHeader title="To-do" subtitle={`${open} tâche${open > 1 ? "s" : ""} à faire · organise tes rappels et priorités`} />
      <div className="p-6"><TodoView tasks={rows} /></div>
    </div>
  );
}
