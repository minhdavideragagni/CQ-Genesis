import json
from unittest.mock import patch

from fastapi.testclient import TestClient

from backend.main import app
from backend.cq_genesis.models import GenerationSettings, PerspectiveInput
from backend.cq_genesis.prompting import build_messages
from backend.cq_genesis.validation import validate_questions


def test_prompt_keeps_distinct_stories_and_data_gaps():
    stories = [
        PerspectiveInput(id="US1", text="Find works by period", priority=70),
        PerspectiveInput(id="US2", text="Find sources for attributions", priority=30),
    ]
    messages = build_messages(
        input_mode="multi_source",
        settings=GenerationSettings(model="example-model"),
        dataset_context="Catalogue of works",
        user_stories="",
        dataset_profile="work, artist, year",
        dataset_sample=[],
        perspectives=stories,
    )
    assert "Missing data must never erase a valid need" in messages[0]["content"]
    assert '"story_ids"' in messages[0]["content"]
    assert '"coverage_review"' in messages[0]["content"]
    assert '"id": "US1"' in messages[1]["content"]
    assert '"priority": 30' in messages[1]["content"]


def test_validation_does_not_invent_invalid_story_links():
    questions, notes = validate_questions(
        {"questions": [{
            "question": "Which sources support an attribution?",
            "source": "user_stories",
            "story_ids": ["US2", "US99"],
            "dataset_relation": "missing",
            "dataset_fields": [],
        }]},
        "multi_source",
        perspective_ids={"US1", "US2"},
    )
    assert questions[0].story_ids == ["US2"]
    assert questions[0].dataset_relation == "missing"
    assert any("Unknown story ID" in note for note in notes)


def test_api_accepts_distinct_stories_and_rejects_bad_priorities():
    client = TestClient(app)
    stories = [
        {"id": "US1", "text": "Find works", "priority": 70},
        {"id": "US2", "text": "Track sources", "priority": 30},
    ]
    data = {"input_mode": "multi_source", "provider": "openai",
            "model": "example-model", "api_key": "test-key",
            "perspectives_json": json.dumps(stories)}
    output = json.dumps({"questions": [
        {"question": "Which sources support an attribution?", "source": "user_stories",
         "story_ids": ["US2"], "dataset_relation": "missing", "dataset_fields": []}
    ], "coverage_review": [
        {"story_id": "US2", "unaddressed_needs": ["How did attributions change?"]}
    ]})
    with patch("backend.cq_genesis.generation.create_llm_client", return_value=object()), \
         patch("backend.cq_genesis.generation.call_llm", return_value=(output, {}, [])):
        result = client.post("/generate", data=data,
                             files={"dataset": ("works.csv", b"work,artist\nA,B\n", "text/csv")})
    assert result.status_code == 200, result.text
    assert result.json()["questions"][0]["story_ids"] == ["US2"]
    assert result.json()["metadata"]["perspective_priorities"] == {"US1": 70, "US2": 30}
    assert result.json()["coverage_review"][0]["unaddressed_needs"] == ["How did attributions change?"]
    bad = [dict(stories[0]), dict(stories[1])]
    bad[0]["priority"] = 80
    result = client.post("/generate", data={**data, "perspectives_json": json.dumps(bad)})
    assert result.status_code == 400
    assert "100%" in result.json()["detail"]


def test_legacy_question_shape_still_valid():
    questions, _ = validate_questions(
        {"questions": [{"question": "Which works belong to a period?", "source": "dataset"}]},
        "dataset_only",
    )
    assert questions[0].source == "dataset"
    assert questions[0].story_ids == []
