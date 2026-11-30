## ADDED Requirements

### Requirement: Entry methods of a subject
The web application SHALL call credentials "métodos de ingreso", SHALL show for the chosen subject its automatic document method, with the document abbreviated only to users who can read people, and its manual methods, SHALL let users who manage access suspend and enable the document method, and SHALL offer in the manual registration only card, RF remote and PIN. The access test SHALL let the user choose the method, and ask for the PIN when the document is typed.

#### Scenario: Document method of a person
- **WHEN** an administrator opens a subject linked to a person with DNI 30.123.456
- **THEN** the entry methods show "Documento", marked as automatic, with "DNI ···456", and the manual methods below

#### Scenario: Suspend from the record
- **WHEN** an administrator suspends the document method and confirms
- **THEN** the method shows that it is suspended and offers to enable it again

#### Scenario: Manual registration
- **WHEN** an administrator adds an entry method to a subject
- **THEN** the form offers card, RF remote and PIN, and not the document

#### Scenario: Test a typed document
- **WHEN** a user tests an access point with a document typed without the PIN
- **THEN** the result is denied and says that the PIN is required, and neither value stays in the page address or the browser
