import { ArrowRight } from "lucide-react";

export default function ResizeHero() {
  return (
    <section className="resize-hero" aria-labelledby="resize-title">
      <div className="hero-type">
        <h1 id="resize-title">Resize an <em>image.</em></h1>
        <p className="introduction">Choose a photo and set the file size you need.</p>
      </div>
      <div className="resize-example" role="group" aria-label="Example of resizing the same landscape photograph">
        <figure className="example-original">
          <div className="example-frame">
            <img src="/alpine-original.jpg" width="960" height="640" alt="An alpine lake beneath a sunlit mountain" />
          </div>
          <figcaption>
            <span>Original</span><strong>76 KB</strong>
            <small>960 × 640 px</small>
          </figcaption>
        </figure>
        <ArrowRight className="example-arrow" aria-hidden="true" strokeWidth={1.4} />
        <figure className="example-output">
          <div className="example-frame">
            <img src="/alpine-resized.jpg" width="480" height="320" alt="The same landscape at half the width and height" />
            <i className="resize-handles" aria-hidden="true" />
          </div>
          <figcaption>
            <span>Resized</span><strong>13 KB</strong>
            <small>480 × 320 px</small>
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
