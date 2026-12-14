import { useProject } from "../../layouts/ProjectLayout";
import { ProjectHeading } from "../../components/ProjectHeading";
import { ScopedActivityTabs } from "../../components/ScopedActivityTabs";
import { ProjectSettingsForm } from "../../components/ProjectSettingsForm";

export function ProjectSettingsView() {
  const { project } = useProject();
  return (
    <>
      <ProjectHeading title={project.name} />
      <ScopedActivityTabs scope="project" resource={project} />
      <div className="project-settings">
        <ProjectSettingsForm />
      </div>
    </>
  );
}
