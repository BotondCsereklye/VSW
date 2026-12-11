from app.core.config import Settings, parse_cors_origins


def test_parse_cors_origins_trims_entries_and_ignores_empty_values() -> None:
    settings = Settings(cors_origins=" http://localhost:5173, ,https://example.com,, ")

    assert parse_cors_origins(settings) == [
        "http://localhost:5173",
        "https://example.com",
    ]


def test_parse_cors_origins_returns_no_origins_when_configuration_is_empty() -> None:
    settings = Settings(cors_origins=" , , ")

    assert parse_cors_origins(settings) == []


def test_parse_cors_origins_does_not_treat_wildcard_as_credentials_safe() -> None:
    settings = Settings(cors_origins="*")

    assert parse_cors_origins(settings) == ["*"]
