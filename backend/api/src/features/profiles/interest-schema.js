import { z } from 'zod'

export const interests = z.enum([
  'food',
  'outdoors',
  'coffee',
  'shopping',
  'music',
  'photography',
  'walking',
  'movies',
  'museums',
  'culture',
  'cooking',
  'reading',
  'architecture',
  'history',
  'animals',
  'fitness',
])
