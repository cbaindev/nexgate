# person-registry Specification

## Purpose
Padrón global de personas (D-21, D-36): ficha completa del documento, cifrada, única para toda la plataforma, con búsqueda por documento limitada y auditada, y vínculo de cada sujeto de una organización con su persona.

## Requirements

### Requirement: Person record
The system SHALL keep a single platform-wide record per person, with a document (type, issuing country and number), last names and first names as separate fields, birth date, sex, nationality, phone, email and address (street, number, floor, apartment, city, province or state, postal code and country). Every field SHALL be required except floor, apartment and postal code.

#### Scenario: Register a person
- **WHEN** a caller with permission to manage people registers a subject with a DNI issued by Argentina, last names, first names, birth date, sex, nationality, phone, email and address
- **THEN** the system creates the person record and links it to the subject

#### Scenario: Invalid record
- **WHEN** a caller sends a person record without last names, with a birth date in the future, a sex other than F, M or X, an unknown country, an invalid email or a document number with characters not allowed for its type
- **THEN** the system responds with HTTP 400 and a problem details document that lists every invalid field

#### Scenario: Document types
- **WHEN** a caller sends a person record
- **THEN** the system accepts the document types DNI, passport and foreign identity document, and rejects any other with HTTP 400

### Requirement: Unique document key
The system SHALL identify a person by the document type, issuing country and normalized number, SHALL keep at most one person per key in the whole platform, and SHALL link a new subject to the existing person when the key already exists instead of creating a second one.

#### Scenario: Same document in two organizations
- **WHEN** organization A registered a person with DNI 30123456 of Argentina and organization B registers a subject with the same document
- **THEN** both subjects are linked to the same person and there is one record for that document

#### Scenario: Normalized number
- **WHEN** a caller registers DNI "30.123.456" and another caller later registers DNI "30123456" of the same country
- **THEN** both refer to the same person

#### Scenario: Same number, other country or type
- **WHEN** a caller registers a passport with the same number as an existing DNI, or the same number issued by another country
- **THEN** the system treats it as a different person

### Requirement: Lookup by document
The system SHALL let a caller with permission to manage people look up a person by document key, returning the full record when it exists so that it can be reused or corrected, and SHALL limit and audit these lookups.

#### Scenario: Existing person
- **WHEN** a caller with permission to manage people looks up a document that exists in the registry
- **THEN** the system responds with HTTP 200 and the full record of the person, without saying which organizations it is linked to

#### Scenario: Unknown document
- **WHEN** a caller looks up a document that is not in the registry
- **THEN** the system responds with HTTP 404

#### Scenario: Too many lookups
- **WHEN** a caller exceeds the allowed number of lookups per minute
- **THEN** the system responds with HTTP 429 and does not perform the lookup

#### Scenario: Without permission
- **WHEN** a guard looks up a document
- **THEN** the system responds with HTTP 403

### Requirement: Person details and correction
The system SHALL let a caller with permission to read people of the whole site read the full record of the person linked to a subject of that site, SHALL show the name and document of that person to callers with permission to read access, and SHALL let a caller with permission to manage people correct the record. A correction SHALL apply to the person in the whole platform.

#### Scenario: Full record
- **WHEN** an administrator reads the person of a subject of its site
- **THEN** the system responds with HTTP 200 and every field of the record

#### Scenario: Summary for the guard
- **WHEN** a guard lists the subjects of its site
- **THEN** each subject carries the last names, first names, document type, issuing country and number of its person, and no birth date, sex, nationality, phone, email or address

#### Scenario: Correct a record
- **WHEN** an administrator of organization A corrects the phone of a person also linked in organization B
- **THEN** the system responds with HTTP 200, and organization B sees the new phone

#### Scenario: Change of document
- **WHEN** a caller corrects the document of a person to the key of another existing person
- **THEN** the system responds with HTTP 409, a problem details document with a stable error code, and nothing changes

#### Scenario: Person not linked to the organization
- **WHEN** a caller reads or corrects a person that has no subject in the active organization
- **THEN** the system responds with HTTP 404, the same response as for a person that does not exist

### Requirement: Protection of personal data
The system SHALL store the person records encrypted at rest except for the keyed hash used to find them, SHALL let only the People module read or write the registry, and SHALL NOT write personal data to logs or traces.

#### Scenario: Data at rest
- **WHEN** the registry tables are read directly from the database
- **THEN** no document number, name, birth date, phone, email or address appears in clear text

#### Scenario: Other modules
- **WHEN** the architecture tests run
- **THEN** they fail if a project other than the People module references the registry data

#### Scenario: Logs of a registration
- **WHEN** a person is registered, looked up, read or corrected
- **THEN** the logs and traces of the request contain no document, name, birth date, phone, email or address

### Requirement: Audit of personal data
The system SHALL record every full read, lookup and correction of a person record with the user, the active organization, the operation and the instant, without the personal data, and SHALL keep these records outside the reach of the organizations.

#### Scenario: Read is audited
- **WHEN** an administrator reads the full record of a person
- **THEN** an audit record with its user, its organization, the person, the operation read and the instant is stored

#### Scenario: Correction is audited
- **WHEN** an administrator corrects a record
- **THEN** an audit record with the operation correction and the names of the changed fields, without their values, is stored
