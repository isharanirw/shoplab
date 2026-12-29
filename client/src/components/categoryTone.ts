import styles from './CategoryTone.module.css';

const TONES: Record<string, string | undefined> = {
  Electronics: styles.electronics,
  Clothing: styles.clothing,
  Home: styles.home,
  Sports: styles.sports,
  Books: styles.books,
  Toys: styles.toys,
};

/** The class that sets the category colour variables (decoration only) for an element and everything inside it. */
export function categoryTone(category: string): string {
  return TONES[category] ?? styles.general ?? '';
}
