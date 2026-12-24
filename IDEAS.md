# Ideas for later

Things to add in the future. None of these are planned or built yet; they are not part of the stages in [TODO.md](TODO.md).

- **Flying fish and other easter-egg fish.** A flying fish that quickly crosses the sky and can be caught by the player, plus more surprise fish of that kind.
- **Shiny fish.** A very rare variant (a very low chance) that swims 30% faster and gives 3 times the experience.
- **A new-player intro flow.** Ask the player's grade level when a new profile starts, then give an overview of the subjects for that grade. It probably makes sense to wait until the phonics and spelling parts exist, so the overview can cover reading as well as math.
- **Phonics and reading in the game.** Brainstorm below. **Higher grade math** has its own list after it.

## Brainstorm: phonics and reading

The fight pop-up already asks a question and offers three or four answers, so most of these reuse that same loop with words in place of numbers. Everything stays gentle: a wrong answer shows the right one and comes back later, and nothing here changes how stars or cosmetics are earned.

**Pre-readers (about 4 to 5)**
- *Letter match:* "Which one is B?" with big letters, then upper and lower case pairs.
- *Letter sounds:* the game says a sound ("sss") and the child picks the letter. Reuses read-aloud.
- *Beginning sounds:* a picture of the caught fish (or its name read aloud) and the child picks the letter it starts with.
- *Rhymes:* "Which word rhymes with cat?" with pictures as well as words.

**Early readers (about 5 to 6)**
- *Sight words:* the first 100 words (the, and, is, you) in small sets. The pop-up shows a word and reads it; the child picks it from the choices.
- *Blending:* three-letter words sounded out in pieces (c-a-t); the child picks the picture or word that matches.
- *CVC and word families:* -at, -an, -ig; build a word by choosing the missing letter ("c_t").
- *Digraphs:* sh, ch, th, wh; "Which word starts with sh?" Fish names such as *fish* and *shark* are natural fits.

**Growing readers (about 6 to 8)**
- *Spelling a fish name:* the fish tells you its name with some letters missing; choose the next letter or drag letters into place. Names are theme words that children want to know.
- *Vowel teams and silent e:* cap and cape, bit and bite; choose the word that matches the picture.
- *Word meaning:* "Which word means the same as big?" or opposites (in a river, the fish swims *up* or *down*).
- *Sentence fill:* "The fish swims in the ___" with three choices.
- *Short reading:* a two-line fish fact, read aloud with the words highlighted, then one question about it.

**Older readers (about 8 and up)**
- *Prefixes, suffixes and plurals:* un-, re-, -ing, -ed; fish or fishes.
- *Homophones:* there / their, sea / see, bass / base.
- *Parts of speech* and *punctuation:* pick the noun; pick the right ending mark.
- *Vocabulary through fish science:* habitat, predator, camouflage, with a picture and a plain definition.

**Ideas that cut across levels**
- A reading level setting next to the math level, so a child can be on grade 2 math and grade 1 reading.
- A subject mix (math only, reading only, or both) in Settings, chosen by a parent.
- Use the existing read-aloud and slow-it-down options so a child who cannot read yet can still play every question type.
- Track missed words the same way missed math questions are tracked, and show them to parents.
- Fonts matter: keep plain, upright letterforms, and show letters with the same a and g shapes children are taught.

## Brainstorm: math in higher grades

Today the game covers add, subtract, multiply and divide with levels. Ways to grow it:

- **More question types at the same levels:** missing numbers (7 + ? = 12), comparing (greater, less, equal), number order, skip counting, even and odd, and place value (tens and ones).
- **Early grades (K to 2):** counting objects and fish on screen, number bonds to 10, doubles, telling time to the hour and half hour, coins, shapes, and simple picture graphs ("how many more perch than trout?").
- **Grades 3 to 4:** multi-digit addition and subtraction, times tables to 12 with fast recall, division with remainders, fractions as parts of a whole (pizza and fish-tank pictures), rounding, area and perimeter of the tank.
- **Grades 5 to 6:** fraction operations, decimals and money, order of operations, factors and multiples, ratios (feed 3 flakes for every 2 fish), simple percentages, negative numbers on a thermometer.
- **Grades 7 and up:** one-step equations, proportions, exponents and square roots, basic probability (what is the chance of a shiny fish), mean, median and mode of the day's catches, and the coordinate plane (steer the hook to the point (3, 4)).
- **Word problems:** short fish-themed stories read aloud ("There are 12 fish. 5 swim away. How many are left?"), a good bridge to reading and spelling too.
- **How it would fit:** a grade-style level for each subject (see the intro-flow idea), levels in `tuning.json` and `questions.js` like today, answers still multiple choice (or typed for older players), and the same soft failure and no-pressure design.
- **Looking after the choices:** very large answer sets and drag-and-drop need keyboard and screen-reader equivalents, and the wrong answers should stay believable but never trick the child.
- **Fish grouping.** Fish with larger numbers spawn together in a group, both in the fish tank and in different places in the pond, so a school looks like a school and some spots have more fish than others.
