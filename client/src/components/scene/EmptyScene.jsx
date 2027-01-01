// The place of the painted scene until its pictures are there: only its sky and the color of its grass. The front page
// has it from the build on, so it shows before the app is there.
export default function EmptyScene() {
  return (
    <div className="scene-fit" aria-hidden="true">
      <div className="scene-window">
        <div className="scene-sky-color is-day" />
        <div className="scene-sky-color is-night" />
        <div className="scene-empty-ground" />
      </div>
    </div>
  );
}
