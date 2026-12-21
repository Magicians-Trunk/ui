/** A step of a MagiciansStepper. */
export interface MagiciansStep {
  title: string;
  /** What a click on the step does, as its tooltip, such as "Goes to Format". */
  says: string;
  /** The step's own colour: any CSS colour. With none, the step takes the theme's. */
  colour?: string;
  /** An icon in place of the step's number, such as `i-lucide-folder`. */
  icon?: string;
}
