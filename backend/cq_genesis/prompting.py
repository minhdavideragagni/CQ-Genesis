from __future__ import annotations

import json

from .models import GenerationSettings, InputMode, PerspectiveInput


PROMPT_VERSION = "CGPS v1.2"

PROMPTING_STRATEGY = (
    "Structured instruction prompting"
)


CQ_PATTERNS = [
    {
        "pattern": (
            "Which [class expression 1] "
            "[object property expression] "
            "[class expression 2]?"
        ),
        "example": "Which pizzas contain pork?",
    },
    {
        "pattern": (
            "How much does [class expression] "
            "[datatype property]?"
        ),
        "example": "How much does a pizza weigh?",
    },
    {
        "pattern": (
            "What type of [class expression] "
            "is [individual]?"
        ),
        "example": "What type of software is it?",
    },
    {
        "pattern": (
            "Is the [class expression 1] "
            "[class expression 2]?"
        ),
        "example": "Is the software open source?",
    },
    {
        "pattern": (
            "What [class expression] has the "
            "[numeric modifier] [datatype property]?"
        ),
        "example": "What pizza has the lowest price?",
    },
    {
        "pattern": "Which are [class expressions]?",
        "example": "Which are gluten-free bases?",
    },
]


QUALITY_EXAMPLES = [
    {
        "principle": (
            "Generalise dataset instances into reusable "
            "domain-level expressions."
        ),
        "incorrect": (
            "How many cases of tuberculosis were reported in 2018?"
        ),
        "correct": (
            "How many cases of a given disease were reported "
            "during a given period?"
        ),
    },
    {
        "principle": (
            "Do not reproduce dataset-specific field names, "
            "codes, or identifiers."
        ),
        "incorrect": (
            "How many COVID_19_CASES are recorded in IT_2021?"
        ),
        "correct": (
            "How many cases of a disease were recorded "
            "in a given territory during a given period?"
        ),
    },
    {
        "principle": "Keep each question atomic.",
        "incorrect": (
            "What is the creator and creation date "
            "of an artwork?"
        ),
        "correct": [
            "Who created a given artwork?",
            "When was a given artwork created?",
        ],
    },
    {
        "principle": (
            "Abstract individual entities into domain concepts."
        ),
        "incorrect": (
            "Who is the author of Harry Potter?"
        ),
        "correct": (
            "Who is the author of a given book?"
        ),
    },
    {
        "principle": (
            "Avoid paraphrased or superficial duplicates."
        ),
        "incorrect": [
            "How many people are affected?",
            "What is the number of affected people?",
        ],
        "correct": (
            "What is the number of people affected "
            "by a given condition?"
        ),
    },
]


def input_mode_instruction(
    input_mode: InputMode,
) -> str:
    if input_mode == "dataset_only":
        return """
Use the structured dataset as a requirement source providing
evidence of the information currently represented within the
domain.

Interpret the dataset through conceptual reverse engineering to
identify:

- the domain being represented;
- candidate domain concepts;
- relationships between concepts;
- attributes and measures;
- temporal, spatial, and categorical dimensions.

The dataset profile and sample are evidence for conceptual
elicitation, not content to be copied literally.

Do not include raw field names, codes, identifiers, abbreviations,
or specific values observed in the sample in the final CQs.

Every generated CQ must use "dataset" as its source.
""".strip()

    if input_mode == "user_stories_only":
        return """
Use the user stories as natural-language requirement sources.

Interpret them to identify domain requirements, information needs,
and the Competency Questions that the resulting ontology should be
able to answer.

If the stories use optional headings such as Persona, Goal, or
Scenario, interpret those headings as structural guidance.

If the stories are written in free form, infer the same information
without requiring a predefined format.

Generalise from specific scenarios while preserving stakeholder
intent.

Every generated CQ must use "user_stories" as its source.
""".strip()

    return """
Interpret structured datasets and user stories as complementary
requirement sources.

Structured datasets provide evidence of the information currently
represented within the domain and support requirement elicitation
through conceptual reverse engineering.

User stories provide natural-language descriptions of domain
requirements and contextual information that may not yet be
represented in the available data.

Use "both" when a Competency Question is supported by both
requirement sources.

Use "dataset" when the requirement is primarily inferred from the
structured dataset.

Use "user_stories" when the requirement is primarily derived from
the user stories.

Do not assume complete correspondence between the two sources.
""".strip()


def language_instruction(
    language: str,
) -> str:
    if language == "same_as_input":
        return (
            "Generate the CQs in the predominant language "
            "of the provided input."
        )

    return f"Generate all CQs in {language}."


def number_instruction(
    settings: GenerationSettings,
) -> str:
    if (
        settings.count_mode == "fixed"
        and settings.fixed_number is not None
    ):
        return (
            f"Generate exactly {settings.fixed_number} "
            "distinct Competency Questions."
        )

    return """
Generate as many CQs as are required to cover the distinct,
meaningful information needs supported by the provided sources.

Cover relevant concepts, relationships, attributes, measures,
classifications, temporal and spatial dimensions, comparisons,
and aggregations when they are supported.

Do not stop after producing only a small representative set.

Do not increase the number by adding paraphrases, unsupported
questions, excessively generic questions, or questions based only
on individual sample records.

Stop when any additional CQ would be redundant, unsupported,
or conceptually insignificant.
""".strip()


def build_messages(
    *,
    input_mode: InputMode,
    settings: GenerationSettings,
    dataset_context: str,
    user_stories: str,
    dataset_profile: str,
    dataset_sample: list[dict],
    perspectives: list[PerspectiveInput] | None = None,
) -> list[dict[str, str]]:
    perspectives = perspectives or []
    perspective_instruction = ""
    perspective_output = ""
    coverage_output = ""
    if perspectives:
        perspective_instruction = """
PERSPECTIVE-AWARE ELICITATION

Each numbered user story is a separate requirement statement that may
express several information needs. Do not merge stories into one
generic stakeholder voice, even if they overlap.
The priority percentages express the knowledge engineer's explicit
preference for attention, not a strict quota and not the importance of
the people. Preserve a meaningful question from a lower-priority story
when it would otherwise disappear. Do not add paraphrases to satisfy
a numerical target. Assign every CQ all and only the story IDs that
actually support it; an empty list is appropriate for a question
suggested solely by the data. A question may have multiple story IDs.

For each CQ assess whether the available dataset represents the
information needed to answer it (represented), lacks that information
(missing), or its meaning is unclear (uncertain). Use not_assessed when
no dataset was supplied. Missing data must never erase a valid need
expressed in a user story. Cite dataset field names only in the
dataset_fields metadata, not in the question text. These assessments
are proposals for the knowledge engineer to verify, not facts about
the future ontology.

After selecting the CQs, inspect each story separately and list
specific information needs from that story that remain unaddressed
by the selected questions. Use an empty list if no clear need remains.
This is a proposed coverage review for human verification, not a
claim that the story has been fully satisfied.
""".strip()
        perspective_output = f'''      "story_ids": ["{perspectives[0].id}"],
      "dataset_relation": "{'uncertain' if input_mode == 'multi_source' else 'not_assessed'}",
      "dataset_fields": [],'''
        coverage_output = ',\n  "coverage_review": ' + json.dumps(
            [
                {"story_id": item.id, "unaddressed_needs": []}
                for item in perspectives
            ],
            ensure_ascii=False,
        )
    system_prompt = f"""
You are an ontology engineer specialised in the elicitation and
formulation of Competency Questions.

A Competency Question is a natural-language question expressing
an information requirement that an ontology should be able to
answer.

CQ-Genesis assists the knowledge engineer throughout the Competency
Question elicitation process.

It supports, rather than replaces, human expertise and does not
impose modelling decisions, requirement interpretations, or
generation strategies.

PROMPTING STRATEGY

Use a structured instruction prompting strategy.

The strategy combines:

1. explicit task instructions;
2. internal conceptual guidance;
3. quality constraints;
4. positive and negative formulation examples;
5. optional Competency Question patterns used as
   linguistic scaffolds rather than mandatory templates;
6. structured JSON output constraints.

INTERNAL CONCEPTUAL ANALYSIS

Before formulating the CQs, internally identify:

- candidate domain classes;
- candidate relationships;
- candidate attributes and measures;
- temporal and spatial dimensions;
- stakeholder goals and information needs;
- terminology that should be used consistently.

Do not output this analysis.

Use it only to formulate abstract and ontology-oriented CQs.

SOURCE INTERPRETATION

{input_mode_instruction(input_mode)}

{perspective_instruction}

OPTIONAL INPUT STRUCTURES

Dataset descriptions may optionally contain headings such as:

- Domain
- Purpose
- Unit of observation
- Provenance
- Additional notes

User stories may optionally contain headings such as:

- Persona
- Goal
- Scenario

These structures are optional guidance for describing requirement
sources.

Do not require them, and do not penalise free-form input.
When headings are absent, infer the relevant information from the
available description.

QUALITY REQUIREMENTS

- Relevance:
  Every CQ must be supported by at least one provided input source.

- Appropriate abstraction:
  Treat dataset profiles and samples as evidence for discovering
  domain-level concepts and information needs.

  Do not include raw column names, identifiers, codes, abbreviations,
  or specific observed values in the final CQs.

  In particular, do not mention specific persons, organisations,
  diseases, years, age groups, territories, products, or other
  observed instances unless the user explicitly asks for
  instance-level questions.

  Generalise observed values into reusable expressions such as
  "a given disease", "a given period", "a given age group",
  "a given territory", or another suitable domain-level term.

- Generality test:
  Before returning a CQ, verify that replacing an observed sample
  value with another value of the same kind would not invalidate
  the question.

- Atomicity:
  Each CQ must express one principal information need.

- Clarity:
  Use concise, grammatical, and unambiguous formulations.

- Terminological consistency:
  Use the same expression for the same domain concept throughout
  the output.

- Conceptual diversity:
  Avoid duplicates, paraphrases, and superficial variations.

- Source faithfulness:
  Do not introduce concepts that are unsupported by the sources.

- Semantic caution:
  Do not assume that every dataset field directly represents a
  meaningful domain concept.

  If a field or value remains ambiguous after considering its
  documentation and surrounding context, do not generate a CQ
  from it.

- Conceptual coverage:
  Cover meaningful information needs even when they cannot be
  expressed through one of the supplied CQ patterns.

LANGUAGE

{language_instruction(settings.language)}

NUMBER OF QUESTIONS

{number_instruction(settings)}

POSITIVE AND NEGATIVE EXAMPLES

{json.dumps(
    QUALITY_EXAMPLES,
    indent=2,
    ensure_ascii=False,
)}

COMPETENCY QUESTION PATTERNS

The following patterns are optional linguistic scaffolds, not
mandatory templates and not an exhaustive inventory of valid CQs.

First identify the supported information need and formulate the CQ
without consulting the pattern inventory.

Pattern assignment is a separate post-generation annotation task.

The default value of the pattern field is "Free-form".

Replace "Free-form" with one of the listed patterns only when the
CQ already exhibits a clear, direct, and unambiguous syntactic and
semantic match with that pattern.

Do not rewrite, simplify, distort, or omit a CQ in order to obtain
a pattern match.

A shared interrogative form or a partial lexical resemblance is not
sufficient evidence of a match.

If the correspondence is approximate, partial, uncertain, or requires
reinterpretation, retain "Free-form".

Pattern coverage is not a quality objective. The number or proportion
of pattern-matched CQs must not influence which information needs are
selected or how they are formulated.

A valid output may contain any proportion of pattern-matched and
free-form CQs.

{json.dumps(
    CQ_PATTERNS,
    indent=2,
    ensure_ascii=False,
)}

OUTPUT FORMAT

Return valid JSON only.

Use exactly this top-level structure:

{{
  "questions": [
    {{
      "id": "CQ1",
      "question": "A natural-language question ending with ?",
      "pattern": "Free-form by default; otherwise one clearly matched CQ pattern",
      "source": "dataset | user_stories | both",
{perspective_output}
      "notes": "A short justification explaining how the CQ is grounded in the input and why the pattern is either a clear match or Free-form"
    }}
  ]{coverage_output}
}}

Do not return markdown, code fences, explanations, clusters,
CQ categories, or any other top-level fields.
""".strip()

    context_parts: list[str] = [
        f"INPUT MODE: {input_mode}"
    ]

    if dataset_context.strip():
        context_parts.append(
            "DATASET CONTEXT AND DOCUMENTATION:\n"
            + dataset_context.strip()
        )

    if perspectives:
        context_parts.append(
            "DISTINCT USER STORIES AND REQUESTED PRIORITIES:\n"
            + json.dumps(
                [item.model_dump() for item in perspectives],
                indent=2,
                ensure_ascii=False,
            )
        )
    elif user_stories.strip():
        context_parts.append(
            "USER STORIES OR REQUIREMENT DESCRIPTION:\n"
            + user_stories.strip()
        )

    if dataset_profile.strip():
        context_parts.append(
            "STRUCTURED DATASET PROFILE:\n"
            + dataset_profile.strip()
        )

    if dataset_sample:
        context_parts.append(
            "REPRESENTATIVE DATASET SAMPLE:\n"
            + json.dumps(
                dataset_sample,
                indent=2,
                ensure_ascii=False,
            )
        )

    context_parts.append(
        "Generate the Competency Questions now."
    )

    return [
        {
            "role": "system",
            "content": system_prompt,
        },
        {
            "role": "user",
            "content": "\n\n".join(
                context_parts
            ),
        },
    ]
