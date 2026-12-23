// Math level definitions: the ranges each level draws from. Plain JS (not JSON) so every browser can import it.
// Rebalancing is a data change: edit the numbers here. See src/questions.js for how they are used.

export default {
  "beginner": {
    "label": "Beginner (age 5)",
    "choices": 3,
    "add": {
      "max": 10
    },
    "sub": {
      "max": 10
    },
    "mul": {
      "a": {
        "min": 2,
        "max": 5
      },
      "b": {
        "min": 2,
        "max": 5
      },
      "maxProduct": 10
    },
    "div": {
      "a": {
        "min": 2,
        "max": 5
      },
      "b": {
        "min": 2,
        "max": 5
      },
      "maxProduct": 10
    },
    "description": "Add and subtract within 10"
  },
  "easy": {
    "label": "Easy (age 6)",
    "choices": 3,
    "add": {
      "max": 20
    },
    "sub": {
      "max": 20
    },
    "mul": {
      "a": {
        "min": 2,
        "max": 10
      },
      "b": {
        "min": 2,
        "max": 10
      },
      "maxProduct": 20
    },
    "div": {
      "a": {
        "min": 2,
        "max": 10
      },
      "b": {
        "min": 2,
        "max": 10
      },
      "maxProduct": 20
    },
    "description": "Add and subtract within 20"
  },
  "medium": {
    "label": "Medium (age 7)",
    "choices": 4,
    "add": {
      "max": 100
    },
    "sub": {
      "max": 100
    },
    "mul": {
      "a": {
        "values": [
          2,
          5,
          10
        ]
      },
      "b": {
        "min": 1,
        "max": 10
      }
    },
    "div": {
      "a": {
        "values": [
          2,
          5,
          10
        ]
      },
      "b": {
        "min": 1,
        "max": 10
      }
    },
    "description": "Add and subtract within 100; times tables for 2, 5 and 10"
  },
  "hard": {
    "label": "Hard (age 8+)",
    "choices": 4,
    "add": {
      "max": 100
    },
    "sub": {
      "max": 100
    },
    "mul": {
      "a": {
        "min": 1,
        "max": 12
      },
      "b": {
        "min": 1,
        "max": 12
      }
    },
    "div": {
      "a": {
        "min": 1,
        "max": 12
      },
      "b": {
        "min": 1,
        "max": 12
      }
    },
    "description": "Times tables up to 12, and division"
  }
};
