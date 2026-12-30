// All past lessons in a list, from the Lessons tile on Profile.

import { LessonList } from "../lesson/LessonList.tsx";
import { BackLink } from "../ui/BackLink.tsx";

export function Lessons() {
  return (
    <div className="space-y-6">
      <BackLink to="/profile" label="Profile" />
      <h1 className="font-display text-3xl font-medium tracking-tight sm:text-4xl">Past lessons</h1>
      <LessonList />
    </div>
  );
}
