# system-log Specification

## Purpose
Log de las advertencias y los errores de la API y de los procesos de fondo, sin datos personales, que solo leen los operadores de plataforma y que se busca por el código de referencia que ve el usuario (D-53).

## Requirements

### Requirement: System entries
The system SHALL store every warning and error that the API and the background processes log, with the instant, the level, the process, the category, the message, the exception when there is one, the correlation identifier and the organization when there is one, SHALL NOT store personal data or secrets in them, and SHALL NOT delay or fail a request when it cannot store them.

#### Scenario: Unexpected error with a reference code
- **WHEN** a request fails with an unexpected error and the user sees the reference code of the response
- **THEN** there is a system entry with the level error, that correlation identifier, the organization and the exception

#### Scenario: Background process warning
- **WHEN** a background process logs a warning
- **THEN** there is a system entry with the process workers and the level warning

#### Scenario: Information is not stored
- **WHEN** the API logs a message with the information level
- **THEN** no system entry is stored for it

#### Scenario: Database not available for the log
- **WHEN** the system entries cannot be stored
- **THEN** the requests keep being answered and the lost entries are counted in a metric

#### Scenario: No personal data
- **WHEN** an operation with a person record fails
- **THEN** its system entry contains no field of the person record

### Requirement: Reading the system log
The system SHALL let only platform operators read the system entries, filtered by level, period and correlation identifier, from the newest and paged, SHALL respond with HTTP 403 to any other caller, and SHALL remove the entries older than the retention of the platform, 30 days by default.

#### Scenario: Search by reference code
- **WHEN** a platform operator searches the system log by the reference code a user reported
- **THEN** the system returns the entries of that request

#### Scenario: Administrator of an organization
- **WHEN** an administrator of an organization who is not a platform operator reads the system log
- **THEN** the system responds with HTTP 403

#### Scenario: Purge after the retention
- **WHEN** the daily purge runs
- **THEN** the system entries older than the retention no longer exist
