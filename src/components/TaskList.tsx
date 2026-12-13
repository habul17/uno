"use client";

import { useState, useTransition } from "react";
import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { deleteTask, reorderTasks, toggleTask } from "@/app/actions";

export type TaskItem = { id: string; title: string; done: boolean };

function Row({ task, removable, onToggle, onRemove }: { task: TaskItem; removable: boolean; onToggle: () => void; onRemove: () => void }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: task.id });
  return (
    <div ref={setNodeRef} className="trow" style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.6 : 1 }}>
      <button className="row2" onClick={onToggle} aria-pressed={task.done}>
        <span className={"box" + (task.done ? " on" : "")} aria-hidden="true">
          {task.done && (
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l5 5 9-10" /></svg>
          )}
        </span>
        <span className={task.done ? "done" : ""}>{task.title}</span>
      </button>
      {removable && (
        <button className="xbtn" onClick={onRemove} aria-label={`Remove ${task.title}`}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      )}
      <button ref={setActivatorNodeRef} className="grip" aria-label={`Reorder ${task.title}`} {...attributes} {...listeners}>
        <svg width="14" height="18" viewBox="0 0 14 18" fill="currentColor" aria-hidden="true">
          <circle cx="4" cy="4" r="1.6" /><circle cx="10" cy="4" r="1.6" /><circle cx="4" cy="9" r="1.6" /><circle cx="10" cy="9" r="1.6" /><circle cx="4" cy="14" r="1.6" /><circle cx="10" cy="14" r="1.6" />
        </svg>
      </button>
    </div>
  );
}

// The parent gives this component a key built from the server data, so it resets when the server state changes.
export function TaskList({ appId, tasks, removable = false }: { appId: string; tasks: TaskItem[]; removable?: boolean }) {
  const [items, setItems] = useState(tasks);
  const [, start] = useTransition();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function onDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    const next = arrayMove(items, items.findIndex((t) => t.id === active.id), items.findIndex((t) => t.id === over.id));
    setItems(next);
    start(() => reorderTasks(appId, next.map((t) => t.id)));
  }

  function toggle(task: TaskItem) {
    setItems((list) => list.map((t) => (t.id === task.id ? { ...t, done: !t.done } : t)));
    start(() => toggleTask(task.id, !task.done));
  }

  function remove(task: TaskItem) {
    setItems((list) => list.filter((t) => t.id !== task.id));
    start(() => deleteTask(task.id));
  }

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={items.map((t) => t.id)} strategy={verticalListSortingStrategy}>
        <div className="col">
          {items.map((t) => (
            <Row key={t.id} task={t} removable={removable} onToggle={() => toggle(t)} onRemove={() => remove(t)} />
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
}
