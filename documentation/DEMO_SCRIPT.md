# Demonstration script (about 10 minutes)

## Preparation

1. Start PostgreSQL, the backend, the AI service and the frontend. As administrator, open System settings and check that the AI service is **Connected**.
2. Prepare two photos **that you took yourself**: a pothole, and the same place after repair (or a similar intact road).
3. Open three browser windows, for example a normal one, a private one and a second browser: citizen, officer (`roads@civicsense.test`), administrator.
4. Practise voice input once. It needs the internet.

## Steps

| Minute | Window | Show | Say |
|---|---|---|---|
| 0–1 | Visitor | Landing page | "Citizens often do not know what happens after a complaint. This system shows every step." |
| 1–4 | Citizen | Report a problem. Speak a Marathi sentence, for example "रस्त्यावर मोठा खड्डा पडला आहे", correct the text and add it. Add the photo. Press **Suggest a category with AI**, then use GPS and submit. | "The AI suggests and names its method. The citizen decides." |
| 4–5 | Citizen | Complaint page: department, priority points, impact points | "No hidden score. Every point has a reason." |
| 5–6 | Second citizen | Report the same place in different words | "Both reports are kept, but linked. The impact score rises." |
| 6–8 | Officer | Open the complaint, assign, start work. Try to finish: the button is disabled. Upload the after photo, then resolve. | "Without evidence, no complaint can be closed. The AI describes the change but does not judge the repair." |
| 8–9 | Citizen | Reopen with a comment, or confirm | "The citizen has the last word." |
| 9–10 | Administrator | Overview, SLA monitoring, map with clusters, heatmap and recurring problems, audit log | "All numbers come from PostgreSQL." |

## If something fails

- **AI service down:** use it as a feature. Stop it, submit a complaint, and show that it is saved and analysed after a restart (about one minute).
- **No internet:** maps and voice input do not work. Type the text and enter the coordinates by hand.
- **Wrong AI category:** show the officer's **Correct** function and explain the measured error rate.
